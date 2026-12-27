import {norm,comparable} from "./market-radar-7110.js";
export const localDay=(d=new Date())=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Cuiaba",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
export function offerKey(o){return [o.city,o.uf,o.storeId,norm(o.name),norm(o.unit),o.observed].join("|")}
export function latestOffers(records,city,uf,date=localDay()){
 const latest=new Map();for(const o of records){if(o.kind!=="price"||norm(o.city)!==norm(city)||o.uf!==uf||o.observed>date)continue;const k=[o.storeId,norm(o.name),norm(o.unit)].join("|");if(!latest.has(k)||latest.get(k).at<=o.at)latest.set(k,o)}
 return [...latest.values()].filter(o=>o.until>=date);
}
export function priceMatches(item,offer){return comparable(item,offer)}
export function parseOfferText(text){return text.split(/\n/).flatMap(line=>{const m=line.trim().match(/^(.+?)\s+(?:R\$\s*)?(\d{1,5}(?:\.\d{3})*,\d{2})(?:\s*(?:\/\s*)?(kg|un|und|unidade))?\s*$/i);if(!m||!m[3]||m[1].length>120||/^(total|validade|ofertas?)$/i.test(m[1]))return [];return [{name:m[1].trim(),price:Math.round(Number(m[2].replaceAll(".","").replace(",","."))*100),unit:m[3]?.toLowerCase()==="kg"?"kg":m[3]?"unidade":"a conferir"}]})}
export function createJournal({scope,group,edit,api}){
 const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
 const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const prefix=()=> "mc-offers-v1:"+scope();
 let busy=false;
 function records(){return read(prefix()+":records",[])}
 async function sync(){
  const s=scope(),g=group();if(!s||!g||busy)return;busy=true;const k=prefix(),queue=read(k+":queue",[]);try{
   const batch=queue.slice(0,50),r=await api("offerJournal",{group:g,records:batch});if(scope()!==s)return;
   const ack=new Set(batch.map(x=>x.id)),remaining=read(k+":queue",[]).filter(x=>!ack.has(x.id));
   const merged=new Map([...r.records,...remaining].map(x=>[x.id,x]));
   write(k+":records",[...merged.values()]);write(k+":queue",remaining);
   if(remaining.length)setTimeout(sync,150);
  }catch{}finally{busy=false}
 }
 function save(values){if(!scope()||!edit()||!values.length)return false;const k=prefix(),all=records(),queue=read(k+":queue",[]),map=new Map(all.map(x=>[x.id,x]));for(const v of values){const o={...v,id:v.id||crypto.randomUUID(),at:v.at||Date.now()};const same=[...map.values()].find(x=>x.kind===o.kind&&x.source===o.source&&x.observed===o.observed&&x.storeId===o.storeId&&(o.kind==="visit"||offerKey(x)===offerKey(o)&&x.price===o.price&&x.until===o.until&&x.conditions===o.conditions));if(same)continue;map.set(o.id,o);queue.push(o)}try{write(k+":queue",queue);write(k+":records",[...map.values()]);void sync();return true}catch{return false}}
 window.addEventListener("online",()=>void sync());
 return {records,save,sync,pending:()=>read(prefix()+":queue",[]).length};
}
