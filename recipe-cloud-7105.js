// Shared family recipe state; a durable local outbox stores only changed record identities.
const storageKey=scope=>"mc-recipes-v1:"+scope;
const read=(storage,scope)=>{try{return JSON.parse(storage.getItem(storageKey(scope))||"null")}catch{return null}};
const write=(storage,scope,state)=>storage.setItem(storageKey(scope),JSON.stringify(state));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const newMeta=()=>({version:1,cursor:0,pending:{},confirmed:false});
const validId=id=>typeof id==="string"&&/^(https:\/\/|meal:\d+$)/.test(id)&&id.length<=350;
export function recipeRecords(s={}){
 const out=new Map();
 for(const [id,r] of Object.entries(s.favorites||{}))if(validId(id)&&r)out.set("f:"+id,r);
 for(const [id,v] of Object.entries(s.votes||{}))if(validId(id)&&[1,-1].includes(v))out.set("v:"+id,{vote:v,recipe:s.rated?.[id]||null});
 if(s.items?.length)out.set("last",{items:s.items,online:s.online||[],searched:!!s.searched});
 if(s.historyItems?.length||s.historyPool?.length||s.historySeen?.length)out.set("history",{historyItems:s.historyItems||[],historyPool:s.historyPool||[],historyBatch:s.historyBatch||[],historySeen:s.historySeen||[],historyRound:s.historyRound||0});
 if(s.autoSeen?.length)out.set("seen",s.autoSeen);
 return out
}
export function applyRecipeRecord(s,key,value){
 if(key.startsWith("f:")&&validId(key.slice(2))){s.favorites??={};if(value===null)delete s.favorites[key.slice(2)];else s.favorites[key.slice(2)]=value}
 else if(key.startsWith("v:")&&validId(key.slice(2))){s.votes??={};s.rated??={};const id=key.slice(2);if(value===null){delete s.votes[id];delete s.rated[id]}else{s.votes[id]=value.vote;if(value.recipe)s.rated[id]=value.recipe;else delete s.rated[id]}}
 else if(key==="last"){s.items=value?.items||[];s.online=value?.online||[];s.searched=!!value?.searched}
 else if(key==="history"){for(const k of ["historyItems","historyPool","historyBatch","historySeen"])s[k]=value?.[k]||[];s.historyRound=value?.historyRound||0}
 else if(key==="seen")s.autoSeen=value||[]
}
export function createRecipeCloud({storage,account,groups,transport,onRemote=()=>{},onStatus=()=>{},online=()=>true,makeId=()=>crypto.randomUUID(),delay=350}){
 const running=new Map(),lastPoll=new Map(),timers=new Map(),errors=new Map(),discarded=new Set();
 const current=scope=>account()===scope.split(":")[0]&&groups().some(g=>scope===account()+":"+g.id);
 const role=scope=>groups().find(g=>scope===account()+":"+g.id)?.role;
 const editable=scope=>["owner","editor"].includes(role(scope));
 function schedule(scope){if(!current(scope)||!online()||timers.has(scope))return;timers.set(scope,setTimeout(()=>{timers.delete(scope);void sync(scope,true)},delay))}
 function persist(scope,state,{initial=false}={}){
  const old=read(storage,scope)||{},before=recipeRecords(old),after=recipeRecords(state),meta=old.cloud?.version===1?old.cloud:newMeta();
  if(!old.cloud&&editable(scope)){for(const key of before.keys())meta.pending[key]={id:makeId(),seed:true};if(initial)for(const key of after.keys())if(!meta.pending[key])meta.pending[key]={id:makeId(),seed:true}}
  if(editable(scope)){for(const key of new Set([...before.keys(),...after.keys()]))if(!same(before.get(key),after.get(key)))meta.pending[key]={id:makeId(),seed:initial&&!old.cloud};}
  else if(role(scope)==="viewer"&&Object.keys(meta.pending).length){discarded.add(scope)} // never upload as a viewer
  state.cloud=meta;write(storage,scope,state);
  if(Object.keys(meta.pending).length||!meta.confirmed)schedule(scope);
  return true
 }
 function prepare(scope,state){return persist(scope,state,{initial:true})}
 function pendingCount(){const u=account();if(!u)return 0;return groups().reduce((sum,g)=>sum+Object.keys(read(storage,u+":"+g.id)?.cloud?.pending||{}).length,0)}
 function status(scope){const s=read(storage,scope);if(!s?.cloud?.confirmed)return "Receitas aguardando sincronização";if(errors.has(scope))return "Receitas: sincronização pendente";if(Object.keys(s.cloud.pending||{}).length)return "Receitas aguardando envio";return ""}
 async function sync(scope,force=false){
  if(!current(scope)||!online())return false;
  if(running.has(scope))return running.get(scope);
  if(!force&&Date.now()-(lastPoll.get(scope)||0)<20000)return true;
  const task=(async()=>{
   let start=read(storage,scope);if(!start)return true;
   if(!start.cloud){prepare(scope,start);start=read(storage,scope)}
   if(!editable(scope)&&Object.keys(start.cloud.pending||{}).length){errors.set(scope,"Acesso somente leitura");onStatus();return false}
   let loops=0;
   try{while(current(scope)&&online()&&loops++<100){
    const local=read(storage,scope);if(!local?.cloud)return false;const meta=local.cloud,records=recipeRecords(local),ops=[];let bytes=0;
    for(const [key,p] of Object.entries(meta.pending||{})){const op={key,id:p.id,seed:!!p.seed,value:records.get(key)??null},size=JSON.stringify(op).length;if(ops.length&&(ops.length>=25||bytes+size>1500000))break;ops.push(op);bytes+=size}
    const result=await transport(scope,{cursor:meta.cursor||0,ops});
    if(!current(scope))return false;
    if(!result||!Array.isArray(result.rows)||!Array.isArray(result.acked)||!Number.isSafeInteger(result.cursor))throw Error("Resposta de sincronização inválida");
    const latest=read(storage,scope);if(!latest?.cloud)return false;const cloud=latest.cloud,acked=new Set(result.acked),changed=[];
    for(const op of ops)if(acked.has(op.id)&&cloud.pending[op.key]?.id===op.id)delete cloud.pending[op.key];
    // An edit made during an in-flight upload stays local and is sent in the next batch.
    for(const row of result.rows){if(cloud.pending[row.key])continue;const before=recipeRecords(latest).get(row.key)??null;if(!same(before,row.value)){applyRecipeRecord(latest,row.key,row.value);changed.push(row.key)}}
    cloud.cursor=Math.max(cloud.cursor||0,result.cursor);cloud.confirmed=true;write(storage,scope,latest);errors.delete(scope);lastPoll.set(scope,Date.now());onRemote(scope,latest,changed);onStatus();
    if(!result.more&&!Object.keys(cloud.pending).length)return true;
    if(!ops.length&&!result.more&&Object.keys(cloud.pending).length)continue
   }return false}catch(e){errors.set(scope,String(e.message||e));onStatus();return false}
  })();running.set(scope,task);try{return await task}finally{running.delete(scope)}
 }
 async function syncAll(active,force=false){
  const u=account();if(!u)return true;
  const scopes=groups().map(g=>u+":"+g.id).filter(s=>s===active||read(storage,s));
  // Seed older local data for every accessible family before checking the outbox.
  for(const s of scopes){const state=read(storage,s);if(state&&!state.cloud)prepare(s,state)}
  const eligible=scopes.filter(s=>s===active||Object.keys(read(storage,s)?.cloud?.pending||{}).length);
  const results=await Promise.all(eligible.map(s=>sync(s,force)));return results.every(Boolean)&&pendingCount()===0
 }
 return {persist,prepare,sync,syncAll,pendingCount,status}
}
