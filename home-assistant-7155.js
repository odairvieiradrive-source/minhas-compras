import {searchKey,matchesSearch} from "./search-7152.js";
import {essentialCategory,productRule,DAY} from "./pantry-model-7154.js";
export const brl=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const numWords={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,quinze:15,trinta:30};
const count=(s,fallback)=>Math.max(1,Math.min(90,Number(s)||numWords[s]||fallback));
const wordNum="\\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|trinta";
const dayCount=q=>q.match(new RegExp("\\b("+wordNum+") dias?\\b"))?.[1];
function moneyValue(raw){const m=String(raw).match(/(?:R\$\s*|(?:até|ate|orçamento de|orcamento de|limite de)\s+)(\d+(?:\.\d{3})*(?:,\d{1,2})?)(?!\d)/i);if(!m)return null;const n=Math.round(Number(m[1].replace(/\./g,"").replace(",","."))*100);return Number.isSafeInteger(n)&&n>=0&&n<=100000000?n:null}
const category=q=>/\blimpeza\b/.test(q)?"Limpeza":/\bhigiene\b/.test(q)?"Higiene":/\b(carnes?|proteinas?|acougue)\b/.test(q)?"Proteínas":/\b(hortifruti|frutas|verduras|legumes)\b/.test(q)?"Hortifrúti":null;
const categoryMatch=(x,cat)=>!cat||(cat==="Proteínas"?/proteina|carne/i.test(searchKey(x.rule?.kind||"")):x.rule?.kind===cat);
const addWords=/\b(adicion\w*|coloc\w*|inclu\w*|ponha|poe|rep[oô]r|repo[nm]\w*|reabastec\w*|mont\w*|faz\w*|fac\w*|crie|prepare|comprar)\b/;
const queryWords=/\b(quais|qual|quanto|quantos|mostr\w*|liste|o que|tem|tenho|esta|estao|como)\b/;
export function parseAssistantIntent(raw,previous=null){
 const q=searchKey(raw),days=dayCount(q),budget=moneyValue(raw),cat=category(q),ess=/\b(essencia\w*|basicos?|mantimentos basicos|indispensave\w*)\b/.test(q),low=/\b(vermelh\w*|critic\w*|acab\w*|baix\w*|falt\w*|repor|reposicao|esgotad\w*)\b/.test(q),empty=/\b(esgotad\w*|zerad\w*|sem estoque)\b/.test(q)&&!/\b(baix\w*|critic\w*|acabando)\b/.test(q);
 const follow=previous&&q.length<100&&/^(e |so |somente |apenas |agora |tambem |para |ate |com |de |os |as )/.test(q);
 if(/\b(convid\w*|compartilh\w*|esposa|marido)\b/.test(q)&&/\b(como|convid\w*|compartilh\w*)\b/.test(q))return {type:"help",topic:"family"};
 if(/\b(cardapio|menu semanal)\b/.test(q))return {type:"mealplan",days:count(days,7)};
 if(/\b(receita\w*|jantar|almoco|sobremesa|cafe da manha|cozinhar|preparar|fazer hoje)\b/.test(q)&&!(/\b(preco|gastei|gastos|quanto|adicion\w*)\b/.test(q)))return {type:"recipes",meal:/sobremesa/.test(q)?"Sobremesa":/cafe da manha/.test(q)?"Café da manhã":/almoco/.test(q)?"Almoço":/jantar/.test(q)?"Jantar":null};
 if(/\b(validade|venc\w*|expir\w*)\b/.test(q))return {type:"expiry"};
 if(/\b(ofertas?|promoc\w*|mercados? mais baratos?)\b/.test(q))return {type:"offers",query:q};
 if(/\b(paguei|pago|preco|valor|barat\w*|caro)\b/.test(q)&&/\b(onde|quanto|qual|compar\w*|menor|mais barato)\b/.test(q)&&! /\b(gast\w*|mes)\b/.test(q))return {type:"prices",query:q};
 if((budget!=null&&(addWords.test(q)||/\blista\b/.test(q)))||(addWords.test(q)&&(low||ess||cat||days||/\b(todos|todas|mantimentos|estoque)\b/.test(q)))||(follow&&previous.type==="restock"&&(ess||cat||days||budget!=null||low))){
  return {type:"restock",essential:ess||!!(follow&&previous.essential),empty,category:cat||(follow?previous.category:null),days:days?count(days,15):follow?previous.days:null,budget:budget??(follow?previous.budget:null)};
 }
 if(/\b(gast\w*|despes\w*|orcamento|total de compras)\b/.test(q)||(follow&&previous.type==="spending"&&/\b(mes|carne|limpeza|higiene|arroz|feijao)\b/.test(q)))return {type:"spending",query:q,category:cat||(follow?previous.category:null),lastMonth:/\b(mes passado|mes anterior|ultimo mes)\b/.test(q),filter:follow&&/\bmes (passado|anterior|atual)\b/.test(q)?previous.filter||previous.query:q};
 if((low||ess||/\b(despensa|estoque|mantimentos)\b/.test(q))&&(queryWords.test(q)||!addWords.test(q))||(follow&&previous.type==="stock"&&(cat||ess||low)))return {type:"stock",category:cat||(follow?previous.category:null),essential:ess||!!(follow&&previous.essential),low:low||!!(follow&&previous.low),empty:empty||!!(follow&&previous.empty),query:q};
 if(/^\s*(?:adicione|adicionar|adiciona|coloque|coloca|inclua|inclui|ponha|poe)\b/.test(q)&&! /\b(todos|todas|itens|produtos|lista inteira|estoque|faltantes|receita|isso|aquilo|esses|estes|essenciais|vermelho|critico)\b/.test(q))return {type:"add",text:String(raw).replace(/^\s*(?:adicione|adicionar|adiciona|coloque|coloca|inclua|inclui|ponha|põe|poe)\s+/i,"").replace(/\s+(?:na|à|a) lista(?: de compras)?\s*$/i,"")};
 return {type:"ask"};
}
export function restockCandidates(rows,intent={},now=Date.now()){
 const active=rows.filter(s=>!s.ignored&&!s.rule?.durable&&categoryMatch(s,intent.category));const groups=new Map();
 for(const s of active){const k=essentialCategory(s.name);if(k){const a=groups.get(k)||[];a.push(s);groups.set(k,a)}}
 let filtered=active.filter(s=>intent.empty?s.qty<=.01:intent.days?s.daily>0&&s.qty<s.daily*intent.days:s.low);
 if(intent.essential){filtered=filtered.filter(s=>{const k=essentialCategory(s.name),a=groups.get(k);return k&&a?.every(x=>intent.days?x.daily>0&&x.qty<x.daily*intent.days:x.low)});const seen=new Set();filtered=filtered.sort((a,b)=>(b.latest||0)-(a.latest||0)).filter(s=>{const k=essentialCategory(s.name);if(seen.has(k))return false;seen.add(k);return true})}
 return filtered.sort((a,b)=>Number(!!essentialCategory(b.name))-Number(!!essentialCategory(a.name))||Number(a.qty>0)-Number(b.qty>0)||(a.daysLeft??999)-(b.daysLeft??999)||a.name.localeCompare(b.name,"pt-BR"));
}
export function planRestock({rows,intent,estimate,inList=()=>false,identity=searchKey,existing=0}){
 const planned=[],seen=new Set();let remaining=intent.budget==null?Infinity:Math.max(0,intent.budget-existing),omitted=0,already=0;
 for(const s of restockCandidates(rows,intent)){const k=identity(s.name);if(!k||seen.has(k)||inList(s.name)){already++;continue}seen.add(k);
 const target=intent.days&&s.daily>0?s.daily*intent.days:Math.max(s.capacity||0,s.daily>0?s.daily*7:1,1);
 let qty=Math.max(1,Math.min(100,Math.ceil(target-s.qty)));const quote=estimate(s.name)||{};const price=Number(quote.price);
 if(!Number.isSafeInteger(price)||price<=0||price>100000000){omitted++;continue}
 if(price*qty>remaining){if(Math.floor(remaining/price)<1){omitted++;continue}qty=Math.floor(remaining/price);omitted++}
 remaining-=price*qty;planned.push({name:s.name,qty,price,source:quote.source==="history"?"Último preço registrado":"Estimativa",essential:!!essentialCategory(s.name),perishable:!!s.rule?.perishable})
 }
 return {items:planned,total:planned.reduce((n,x)=>n+x.qty*x.price,0),omitted,already};
}
const monthKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0")].join("-");
const dateLabel=t=>new Date(t).toLocaleDateString("pt-BR");
const stop=new Set("onde quanto qual quais foi foram eu a o os as de do da dos das no na em com para por um uma que mais menos barato barata menor preco valor paguei pago gastei gasto gastos compras compra este esse neste nesse mes passado anterior atual ultimo agora compare comparar me mostra mostrar estao esta estive tem tenho historico produto produtos meu minha quero saber custou custa mercado mercados supermercado supermercados estabelecimento estabelecimentos".split(" "));
function meaningful(q){return searchKey(q).split(" ").filter(w=>w.length>2&&!stop.has(w))}
export function queryRows(rows,query,cat){const candidates=cat?rows.filter(x=>categoryMatch({rule:productRule(x.name)},cat)):rows;const generic=new Set("carne carnes proteina proteinas acougue limpeza higiene hortifruti frutas verduras legumes casa categoria".split(" "));const tokens=meaningful(query).filter(t=>!cat||!generic.has(t));if(!tokens.length)return candidates;return candidates.filter(x=>tokens.every(t=>matchesSearch(x.name+" "+(x.store||"")+" "+(x.store_city||""),t)))}
export function financialRows(history,ledger=[]){const map=new Map(history.map(x=>[x.lid+"|"+x.iid,x]));for(const x of ledger){const key=x.lid+"|"+x.iid;if(!map.has(key)&&Number.isSafeInteger(x.amount)&&x.amount>=0)map.set(key,{lid:x.lid,iid:x.iid,list_name:x.list_name,archived:x.archived,qty:1,price:x.amount,name:"",anonymous:true,store:x.store||null,store_id:x.store_id,store_city:x.store_city,store_uf:x.store_uf})}return [...map.values()]}
export function spendAnswer(history,data,intent,now=new Date(),ledger=[]){
 const d=new Date(now);d.setDate(1);if(intent.lastMonth)d.setMonth(d.getMonth()-1);const key=monthKey(d),all=financialRows(history,ledger).filter(x=>monthKey(new Date(x.archived))===key),rows=queryRows(all,intent.filter||intent.query,intent.category);
 const filtered=!!intent.category||meaningful(intent.filter||intent.query).length>0;let total=rows.reduce((n,x)=>n+Math.round(x.qty*x.price),0);const linked=new Set();
 if(!filtered)for(const r of Object.values(data)){if(!r?.checkout||r.checkoutVerified===false||!r.date?.startsWith(key)||!Array.isArray(r.purchaseItemIds)||!r.purchaseItemIds.length||!Number.isSafeInteger(r.total))continue;const match=all.filter(x=>x.lid===r.purchaseListId&&r.purchaseItemIds.includes(x.iid));if(match.length!==r.purchaseItemIds.length||match.some(x=>linked.has(x.iid)))continue;match.forEach(x=>linked.add(x.iid));total+=r.total-match.reduce((a,x)=>a+Math.round(x.qty*x.price),0)}
 return {answer:rows.length?"Em "+key.split("-").reverse().join("/")+", foram registrados "+brl(total)+" em "+(filtered?(intent.category||"produtos encontrados"):"compras")+". "+(filtered?"Valor dos itens identificados no histórico, sem ratear descontos do cupom. Valores anônimos de produtos excluídos não são atribuídos a categorias.":"Considera ajustes de cupons conciliados, quando disponíveis."):"Não encontrei registros correspondentes nesse período.",total,rows};
}
export function priceAnswer(history,data,query){
 const matches=queryRows(history,query,null),groups=new Map();
 const receipts=Object.values(data).filter(r=>r?.checkout&&r.merchant&&Array.isArray(r.purchaseItemIds));
 for(const x of matches.filter(x=>Number.isSafeInteger(x.price)&&x.price>0)){const r=receipts.find(r=>r.purchaseListId===x.lid&&r.purchaseItemIds.includes(x.iid));const where=x.store||r?.merchant||null,city=x.store_city||"",key=[searchKey(x.name),x.store_id||searchKey(where),searchKey(city),x.store_uf||""].join("|");const a=groups.get(key)||[];a.push({...x,where,city});groups.set(key,a)}
 return [...groups.values()].map(a=>a.sort((x,y)=>x.price-y.price||y.archived-x.archived)[0]).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")||a.price-b.price).slice(0,20).map(x=>({name:x.name,price:x.price,date:dateLabel(x.archived),where:x.where,city:x.city,list:x.list_name}));
}

export function activeOffers(records,query="",today=new Date().toLocaleDateString("sv-SE")){
 const tokens=meaningful(query).filter(t=>!["ofertas","oferta","mercados","mercado","promocao","promocoes","melhores","melhor","hoje","regiao","cidade"].includes(t));const map=new Map();
 for(const o of records||[]){if(o.kind!=="price"||typeof o.until!=="string"||typeof o.observed!=="string"||!Number.isSafeInteger(o.price)||o.price<=0||o.observed>today||o.until<today||!/^https:\/\//i.test(o.source||""))continue;if(tokens.length&&!tokens.every(t=>matchesSearch(o.name+" "+o.store+" "+o.city,t)))continue;const k=[o.city,o.uf,o.storeId,searchKey(o.name),o.unit].join("|");if(!map.has(k)||map.get(k).at<o.at)map.set(k,o)}
 return [...map.values()].sort((a,b)=>searchKey(a.name).localeCompare(searchKey(b.name),"pt-BR")||String(a.unit).localeCompare(String(b.unit))||a.price-b.price).slice(0,30);
}
