import {extraIndexes} from "./index-extra.js";
import {recipeSnapshot} from "../recipe-snapshot-7101.js";
import {qnorm as normal,correctQuery,queryGroups,queryScore,isBeefQuery,beefTitle,matchesRecipe,snapshotMatches,candidateScore,searchVariants} from "../recipe-query-7101.js";
export {queryGroups,queryScore};
import {compressedIndex} from "./recipe-index.js";
// Search only published recipe pages on explicitly trusted hosts. No AI-created recipe sources.
const NESTLE="https://www.receitasnestle.com.br",PANEL="https://panelinha.com.br";
const sources={"www.receitasnestle.com.br":"Receitas Nestlé","panelinha.com.br":"Panelinha","www.receiteria.com.br":"Receiteria","www.tudogostoso.com.br":"TudoGostoso","www.seara.com.br":"Seara"};
const validUrl=u=>{try{const x=new URL(u);if(x.protocol!=="https:"||x.username||x.password||x.port||x.search||x.hash||!sources[x.hostname])return false;return x.hostname==="www.receitasnestle.com.br"?/^\/receitas\/[a-z0-9-]+$/.test(x.pathname):x.hostname==="www.tudogostoso.com.br"?/^\/receita\/\d+-[a-z0-9-]+\.html$/.test(x.pathname):/^\/receita\/[a-z0-9-]+\/?$/.test(x.pathname)}catch{return false}};
const plain=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();
function findRecipe(obj){if(!obj||typeof obj!=="object")return null;if(Array.isArray(obj))return obj.map(findRecipe).find(Boolean)||null;if((obj["@type"]==="Recipe"||obj["@type"]?.includes?.("Recipe"))&&Array.isArray(obj.recipeIngredient)&&obj.recipeIngredient.length&&obj.recipeInstructions)return obj;return findRecipe(obj["@graph"])}
function instructions(v){if(typeof v==="string")return [plain(v)].filter(Boolean);if(Array.isArray(v))return v.flatMap(instructions);if(v&&typeof v==="object")return v.text?[plain(v.text)]:instructions(v.itemListElement||v.steps);return []}
function getImage(v){if(Array.isArray(v))return getImage(v[0]);if(typeof v==="object"&&v)return getImage(v.url||v.contentUrl);try{const x=new URL(v);return x.protocol==="https:"&&[new URL(NESTLE).hostname,"i.panelinha.com.br","panelinha.com.br","www.receiteria.com.br","static.itdg.com.br","images.aws.nestle.recipes","d1uz88p17r663j.cloudfront.net","www.seara.com.br"].includes(x.hostname)?x.href:""}catch{return ""}}
export function extractPublished(html,url){if(!validUrl(url))return null;for(const match of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)){try{const r=findRecipe(JSON.parse(match[1]));if(!r)continue;const ingredients=r.recipeIngredient.map(plain).filter(Boolean),steps=instructions(r.recipeInstructions);if(!ingredients.length||ingredients.length!==r.recipeIngredient.length||!steps.length||ingredients.length>70||steps.join(" ").length>10000||!r.name)continue;return {url,title:plain(r.name).slice(0,180),source:sources[new URL(url).hostname],ingredients,steps,image:getImage(r.image),category:plain(Array.isArray(r.recipeCategory)?r.recipeCategory.join(" "):r.recipeCategory),tested:/>\s*Testada(?:\s+por)?\s*</i.test(html)}}catch{}}return null}
async function fetchPage(url,timeout=12000){const r=await fetch(url,{signal:AbortSignal.timeout(timeout),redirect:"error",headers:{"Accept":"text/html,application/xml,text/xml;q=0.9"}});if(!r.ok)throw Error("Fonte indisponível");return r.text()}
let indexCache=null;
async function decompressIndex(encoded){const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));return (await new Response(stream).text()).split("\n")}
async function sourceIndex(){if(!indexCache){const pending=Promise.all([decompressIndex(compressedIndex).then(a=>a.map(s=>NESTLE+"/receitas/"+s)),...extraIndexes.map(({host,compressed})=>decompressIndex(compressed).then(a=>a.map(s=>"https://"+host+"/receita/"+s+"/")))]).then(a=>[...new Set(a.flat())].filter(validUrl));indexCache=pending;pending.catch(()=>{indexCache=null})}return indexCache}
const slug=url=>new URL(url).pathname.split("/").filter(Boolean).at(-1).replace(/-/g," ");
let panelConfig=null,panelConfigAt=0;
async function panelSearch(query){
 // Use the same public search-only configuration supplied to visitors of the publisher's search page.
 if(!panelConfig||Date.now()-panelConfigAt>6*3600000){const html=await fetchPage(PANEL+"/busca?page=1&query="+encodeURIComponent(query),4000);const src=html.match(/src\s*=\s*["']?(\/build\/assets\/hydrate_search-[a-z0-9]+\.js)/i)?.[1];if(!src)throw Error("Busca Panelinha indisponível");const script=await fetchPage(PANEL+src,4000),cfg=script.match(/(?:const|let|var)\s+[\w$]+="([^"]+)",[\w$]+="(lrcfpi14gd2kqnsap-1\.a1\.typesense\.net)"/);if(!cfg)throw Error("Busca Panelinha indisponível");panelConfig={key:cfg[1],host:cfg[2]};panelConfigAt=Date.now()}
 const q=new URLSearchParams({q:normal(query).split(" ").filter(x=>!["na","no","com","de","da","do","e","receita","para"].includes(x)).join(" "),query_by:"title,extra,categories,cuisines,ingredients,description",per_page:"100"});const res=await fetch("https://"+panelConfig.host+"/collections/pan_pages/documents/search?"+q,{signal:AbortSignal.timeout(4500),headers:{"X-TYPESENSE-API-KEY":panelConfig.key},redirect:"error"});if(!res.ok){panelConfig=null;throw Error("Busca Panelinha indisponível")}const data=await res.json();return (data.hits||[]).map(x=>x.document).filter(x=>x?.page_type==="Receitas"&&typeof x.trackback==="string"&&/^\/receita\/[a-z0-9-]+$/.test(x.trackback)).map(x=>PANEL+x.trackback)
}
// Ask the publishers' public search pages as well as consulting their sitemap indexes.
async function publisherSearch(query,host){
 const isRT=host==="www.receiteria.com.br",base="https://"+host;
 const url=base+(isRT?"/?s=":"/busca?q=")+encodeURIComponent(query);
 const html=await fetchPage(url,5000);
 const links=[...html.matchAll(isRT?/\/receita\/[a-z0-9-]+\//gi:/\/receita\/\d+-[a-z0-9-]+\.html/gi)].map(m=>base+m[0]);
 return [...new Set(links)].filter(validUrl).slice(0,45);
}
const snapshotByUrl=new Map(recipeSnapshot.map(r=>[r.url,r]));
const searchCache=new Map();
async function candidatePool(query,groups){
 const existing=searchCache.get(query);if(existing&&Date.now()-existing.at<5*60000)return existing.promise;
 const pending=(async()=>{
  const variants=searchVariants(query);
  const calls=[sourceIndex(),panelSearch(query),publisherSearch(query,"www.receiteria.com.br"),publisherSearch(query,"www.tudogostoso.com.br")];
  // Different publisher searches improve recall without exhausting the page-validation budget.
  for(const [i,v] of variants.slice(1,5).entries())calls.push(publisherSearch(v,i%2?"www.tudogostoso.com.br":"www.receiteria.com.br"));
  const [idx,...web]=await Promise.allSettled(calls);
  const discovered=new Set(web.flatMap(x=>x.status==="fulfilled"?x.value:[]));
  const urls=[...new Set([...(idx.status==="fulfilled"?idx.value:[]),...discovered,...recipeSnapshot.map(r=>r.url)])];
  const candidates=urls.map(url=>{const r=snapshotByUrl.get(url),found=discovered.has(url),title=r?.title||slug(url);
   if(r)return {url,score:matchesRecipe(r,query,groups)?200+candidateScore(title,groups,true):0};
   if(isBeefQuery(query)&&!beefTitle(title))return {url,score:0};
   const score=candidateScore(title,groups,found);
   return {url,score:score?score+(found?30:0):0};
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
  return {candidates,unavailable:idx.status!=="fulfilled"&&web.every(x=>x.status!=="fulfilled")};
 })();
 if(searchCache.size>=20)searchCache.delete(searchCache.keys().next().value);
 searchCache.set(query,{at:Date.now(),promise:pending});return pending;
}
export async function findPublished(query,page=0){query=correctQuery(query);const groups=queryGroups(query);if(!groups.length)return {results:[],total:0,more:false,unavailable:false};const {candidates,unavailable}=await candidatePool(query,groups);
 const size=18,offset=page*size,chosen=candidates.slice(offset,offset+size),results=[];let failed=0;
 // Pages are validated against the full actual recipe, including instructions, not against the title alone.
 for(let i=0;i<chosen.length;i+=6){const settled=await Promise.allSettled(chosen.slice(i,i+6).map(async({url})=>{const cached=snapshotByUrl.get(url);if(cached)return cached;const r=extractPublished(await fetchPage(url,6500),url);if(!r||!matchesRecipe(r,query,groups))return null;return r}));for(const x of settled){if(x.status!=="fulfilled"){failed++;continue}if(!x.value)continue;const {steps,...rest}=x.value;results.push(rest)}}
 return {results,total:candidates.length,more:offset+size<candidates.length,unavailable:unavailable||chosen.length>0&&results.length===0&&failed===chosen.length,skipped:failed}}
export async function publishedDetail(url){if(!validUrl(url))throw Error("Endereço inválido");const cached=snapshotByUrl.get(url);if(cached?.snapshotSteps?.length)return {...cached,steps:cached.snapshotSteps,fromSnapshot:true};const r=extractPublished(await fetchPage(url),url);if(!r)throw Error("Receita não encontrada");return r}
