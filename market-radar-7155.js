/* Independent shopping radar. No Instagram credentials, paid APIs or changes to list state. */
export const norm=s=>String(s||"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const STATES="AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const CATEGORIES={supermarket:"Supermercado",convenience:"Minimercado",grocery:"Mercearia",wholesale:"Atacarejo",butcher:"Açougue",greengrocer:"Hortifrúti",general:"Mercado",farm:"Hortifrúti"};
const safeLink=s=>{try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(u.hostname)&&!/^\d+(?:\.\d+){3}$/.test(u.hostname)&&!/(?:^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(u.hostname)?u.href:""}catch{return ""}};
const clean=s=>String(s||"").trim().slice(0,200);
const af=[
 ["Machadão Atacadista","Av. Ariosto da Riva, 659","supermarket","https://machadao.com.br/2170/promocoes","https://machadao.com.br/3162/machadao-em-alta-floresta"],
 ["DelMoro","Av. Ludovico da Riva Neto, 2920","supermarket","https://delmoro.com.br/","https://delmoro.com.br/lojas-delmoro/"],
 ["Kinfuku – Centro","Av. Ludovico da Riva Neto, 1788","supermarket","","https://www.solutudo.com.br/empresas/mt/alta-floresta/supermercados/supermercado-kinfuku-22547096"],
 ["Kinfuku – Cidade Alta","Av. Amazonas, 1315","supermarket","","https://altafloresta.com.br/pt/estabelecimento/08930324000130"],
 ["Mercado Araguaia","Av. Ulisses Guimarães, Setor D","supermarket","",""],
 ["Mercado Araras","Av. das Ararás, 326","convenience","","https://altafloresta.com.br/pt/estabelecimento/45032543000129"],
 ["Supermercado Tradição","Rua Romanos, Cidade Alta","supermarket","https://tradicaoaltafloresta.com/","https://tradicaoaltafloresta.com/"],
 ["Mercado União","Av. Paulo Pires Pereira, 453","supermarket","",""],
 ["Mercado Marques","Norte 3","supermarket","",""],
 ["Barateiro do Bairro","","supermarket","",""]
];
export function baseline(city,uf){return norm(city)==="alta floresta"&&uf==="MT"?af.map(([name,address,type,website,source],i)=>({id:"af-"+i,name,address,type,website,source,origin:i===9?"Indicado pelo usuário":"Pesquisa local inicial",social:[]})):[]}
export function osmQuery(city,uf,ibge=""){
 if(!STATES.includes(uf)||!String(city).trim()||String(city).length>100)throw Error("Selecione uma cidade válida.");
 const esc=s=>JSON.stringify(s);
 const ref=/^\d{7}$/.test(ibge)?'relation["boundary"="administrative"]["admin_level"="8"]["ref:IBGE"='+esc(ibge)+'];':"";
 return '[out:json][timeout:22];area["boundary"="administrative"]["ISO3166-2"='+esc("BR-"+uf)+']->.uf;('+ref+'relation(area.uf)["boundary"="administrative"]["admin_level"="8"]["name"='+esc(city)+'];);map_to_area->.mun;(nwr(area.mun)["shop"~"^(supermarket|convenience|grocery|wholesale|butcher|greengrocer|general|farm)$"]["name"];);out center tags;';
}
function isSocial(url){try{return /(^|\.)(instagram\.com|facebook\.com|fb\.com)$/i.test(new URL(url).hostname)}catch{return false}}
export function osmStores(data){
 return (data?.elements||[]).filter(x=>x.tags?.name&&CATEGORIES[x.tags.shop]&&!x.tags.disused&&!x.tags.abandoned).map(x=>{
 const t=x.tags,website=safeLink(t.website||t["contact:website"]||""),social=[[t["contact:instagram"]||t.instagram,"instagram.com"],[t["contact:facebook"]||t.facebook,"facebook.com"]].map(([x,host])=>safeLink(x)||(/^[a-z0-9_.]+$/i.test(x||"")?"https://www."+host+"/"+x:"")).filter(Boolean);
 if(isSocial(website))social.push(website);
 return {id:x.type+"-"+x.id,name:clean(t.name),address:clean([t["addr:street"],t["addr:housenumber"],t["addr:suburb"]].filter(Boolean).join(", ")),type:t.shop,website:isSocial(website)?"":website,social:[...new Set(social)],source:"https://www.openstreetmap.org/"+x.type+"/"+x.id,origin:"OpenStreetMap",lat:x.lat??x.center?.lat,lon:x.lon??x.center?.lon};
 })
}
const nameKey=s=>norm(s).replace(/\b(supermercados?|mercadinhos?|mercados?|atacadista|atacarejo|mercearia)\b/g,"").replace(/\s+/g," ").trim();
export function mergeStores(seed,found){
 const out=seed.map(x=>({...x}));for(const x of found){
 const k=nameKey(x.name);const possible=out.filter(s=>nameKey(s.name)===k||s.id.startsWith("af-")&&nameKey(s.name).startsWith(k+" "));
 const addr=norm(x.address),digits=addr.match(/\b\d+\b/)?.[0]; const match=possible.find(s=>addr&&norm(s.address)===addr||digits&&norm(s.address).split(" ").includes(digits))||(possible.length===1&&(!x.address||!possible[0].address)&&possible[0].id.startsWith("af-")?possible[0]:null);
 if(match){match.website=match.website||x.website;match.social=[...new Set([...(match.social||[]),...(x.social||[])])];match.source=match.source||x.source;match.lat=x.lat;match.lon=x.lon;continue}
 if(!out.some(y=>y.id===x.id||nameKey(y.name)===k&&norm(y.address)===addr&&addr))out.push({...x});
 }return out.sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"))
}
const cacheKey=(city,uf)=>"mc-radar-city-v1:"+uf+":"+norm(city);
function getCache(key){try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}}
function saveCache(key,v){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
async function request(url,options={},timeout=14000){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);try{const r=await fetch(url,{...options,signal:ctrl.signal,credentials:"omit"});if(!r.ok)throw Error("Fonte indisponível ("+r.status+")");return r}finally{clearTimeout(timer)}}
export function savedStores(city,uf){const c=getCache(cacheKey(city,uf));return Array.isArray(c?.stores)?{...c,cached:true}:{stores:baseline(city,uf),at:0,cached:false}}
export async function discover(city,uf,ibge,{refresh=false}={}){
 const key=cacheKey(city,uf),cached=getCache(key),seed=baseline(city,uf);
 if(Array.isArray(cached?.stores)&&!refresh)return {...cached,cached:true};
 const query=osmQuery(city,uf,ibge);
 for(const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]){
  try{const r=await request(endpoint,{method:"POST",body:new URLSearchParams({data:query})},26000),d=await r.json();if(!Array.isArray(d.elements)||d.remark)throw Error("Consulta incompleta");const result={stores:mergeStores(seed,osmStores(d)),at:Date.now(),live:true,cached:false};saveCache(key,result);return result}catch{}
 }
 return {stores:mergeStores(seed,cached?.stores||[]),at:cached?.at||0,live:false,cached:!!cached,error:"O mapa não respondeu agora. Tente novamente; a cobertura pode ser incompleta."}
}
export const webFind=(q)=>"https://www.google.com/search?q="+encodeURIComponent(q);
export const mapsFind=(q)=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
export function sourceSearch(store,city,uf,product=""){const q=[store.name,city,uf,product,"ofertas encarte promoção"].filter(Boolean).join(" ");return {web:webFind(q),social:webFind("site:instagram.com "+q),facebook:webFind("site:facebook.com "+q),map:mapsFind([store.name,store.address,city,uf].filter(Boolean).join(", "))}}
function walk(v,visit,depth=0){if(!v||typeof v!=="object"||depth>18)return;if(Array.isArray(v)){for(const o of v.slice(0,1000))walk(o,visit,depth+1);return}visit(v);for(const o of Object.values(v))walk(o,visit,depth+1)}
const isType=(v,t)=>[].concat(v?.["@type"]||[]).some(x=>String(x).split("/").pop()===t);
const dateYMD=(d=new Date())=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Cuiaba",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day};
function localOffer(offer,city,uf){let ok=false;walk(offer.availableAtOrFrom||offer.eligibleRegion||offer.areaServed,x=>{if(norm(x.addressLocality)===norm(city)&&[norm(uf),"br "+norm(uf)].includes(norm(x.addressRegion)))ok=true});return ok}
export function extractPrices(html,url,store,city,uf,now=new Date()){
 const rows=[], today=dateYMD(now);if(!safeLink(url)||typeof html!=="string")return rows;
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  let obj;try{obj=JSON.parse(m[1])}catch{continue}
  walk(obj,p=>{if(!isType(p,"Product")||!p.name)return;for(const offer of [].concat(p.offers||[])){
   if(!isType(offer,"Offer")||offer.priceCurrency!=="BRL"||!localOffer(offer,city,uf))continue;
   if(/OutOfStock|Discontinued|SoldOut/i.test(String(offer.availability||"")))continue;
   const end=String(offer.priceValidUntil||offer.validThrough||"").slice(0,10),start=String(offer.validFrom||"").slice(0,10);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<today||start&&start>today)continue;
   const n=Number(String(offer.price||"").replace(",","."));if(!Number.isFinite(n)||n<=0||n>100000)continue;
   const unit=clean(offer.priceSpecification?.unitText||offer.priceSpecification?.unitCode||p.size||"");
   const link=safeLink(offer.url||p.url)||url;
   if(new URL(link).hostname!==new URL(url).hostname)continue;
   rows.push({name:clean(p.name),price:Math.round(n*100),unit,until:end,source:link,storeId:store.id,store:store.name,checked:now.toISOString(),conditions:clean(offer.description||"Confira condições na fonte")});
  }})
 }
 return [...new Map(rows.map(x=>[x.name+"|"+x.price+"|"+x.unit,x])).values()]
}
// Only open public pages explicitly linked in the directory; no cookies, proxies or login scraping.
export async function scanStore(store,city,uf){
 if(!store.website||isSocial(store.website))return {status:"Sem página pública identificada",prices:[]};
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);try{const r=await fetch(store.website,{redirect:"error",headers:{Accept:"text/html"},signal:ctrl.signal,credentials:"omit"});if(!r.ok)throw Error("Fonte indisponível");const max=1500000;if(Number(r.headers.get("content-length"))>max)throw Error("Fonte extensa");const reader=r.body?.getReader();if(!reader)throw Error("Sem conteúdo");let size=0,html="",decoder=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error("Fonte extensa")}html+=decoder.decode(value,{stream:true})}html+=decoder.decode();const prices=extractPrices(html,store.website,store,city,uf);return {status:prices.length?"Preços publicados com vigência e cidade":"Página acessível, sem preços locais verificáveis",prices}}catch{return {status:"Leitura automática indisponível; consulte a fonte",prices:[]}}finally{clearTimeout(timer)}
}
export function comparable(item,offer){
 // A price for a different brand, size or unit is never treated as the same item.
 const a=norm(item.name),b=norm(offer.name);if(!a||a!==b)return false;
 const unit=norm(offer.unit);return /\b(kg|quilo|kilograma|kgm)\b/.test(unit)?/\bpor (kg|quilo|kilograma)\b/.test(a):/^(un|und|unidade|unit|c62|h87|pc|peca)$/.test(unit);
}
export function compareList(items,offers){
 return items.map(item=>{const matches=offers.filter(o=>comparable(item,o)).sort((a,b)=>a.price-b.price);return {item,offer:matches[0]||null}})}
