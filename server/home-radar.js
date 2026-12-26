import {baseline,extractPrices} from "../market-radar-7110.js";
const cache=new Map();
export async function readMarket(body){
 const store=baseline(body.city,body.uf).find(s=>s.id===body.id&&s.website);
 if(!store)return {status:"Consulte o canal público deste mercado",prices:[]};
 const old=cache.get(store.id);if(old&&Date.now()-old.at<900000)return old.result;
 const root=new URL(store.website),prices=[];let pages=0;
 async function read(url){
 const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(6500),headers:{Accept:"text/html"}});
 if(!res.ok||!res.headers.get("content-type")?.includes("html"))throw Error();
 const reader=res.body.getReader(),decoder=new TextDecoder();let html="",size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>1500000)break;html+=decoder.decode(value,{stream:true})}}finally{await reader.cancel()}
 pages++;prices.push(...extractPrices(html,url,store,body.city,body.uf));return html}
 try{const html=await read(store.website);const links=new Set();for(const m of html.matchAll(/href=["']([^"'<> ]+)["']/gi)){try{const u=new URL(m[1],root);if(u.origin===root.origin&&/oferta|encarte|promoc|alta-floresta/i.test(u.pathname)&&!u.search&&u.href!==store.website)links.add(u.origin+u.pathname)}catch{}}
 await Promise.allSettled([...links].slice(0,3).map(read))}catch{}
 const result={status:pages?pages+" página(s) consultada(s) · "+prices.length+" preço(s) local(is) verificável(is)":"Fonte indisponível",prices:[...new Map(prices.map(x=>[x.name+x.unit+x.price,x])).values()]};cache.set(store.id,{at:Date.now(),result});return result
}
