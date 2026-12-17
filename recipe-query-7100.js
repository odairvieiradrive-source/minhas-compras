import {lexicon} from "./recipe-lexicon-7100.js";
// Query intent is matched against published recipe metadata, never against shopping history.
export const qnorm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const stop=new Set("receita receitas de da do das dos e a o as os com na no em para um uma facil rapida delicioso deliciosa como fazer preparar".split(" "));
// Correct only search terms, never inventory names or the actual recipe ingredients.
const culinary=new Set("fraldinha picanha alcatra maminha patinho contrafile costela coxao musculo file mignon acem hamburguer rosbife cupim lagarto bovina bovino suina suino carne bife frango galinha peixe tilapia bacalhau salmao pernil lombo calabresa camarao macarrao espaguete lasanha nhoque risoto chocolate brigadeiro pudim abacaxi maracuja margarina manteiga mussarela mucarela mozzarella parmesao parmegiana batata cebola alho abobrinha berinjela quiabo mandioca mandioquinha aipim inhame tomate cenoura brocolis couve couveflor repolho pimentao pimenta coentro cheiroverde feijao arroz acucar farinha fermento creme leite condensado fritadeira eletrica churrasqueira churrasqueira assado assada frito frita grelhado grelhada cozido cozida empanado empanada forno panela pressao sobremesa salada torta bolo pao pastel pizza omelete maionese estrogonofe strogonoff farofa churrasco air fryer".split(" "));
const vocabulary=new Map(lexicon.split(" ").map(t=>{const [w,n]=t.split(":");return [w,Number(n)]}));
for(const w of [...culinary,...stop])if(!vocabulary.has(w))vocabulary.set(w,3);
const byLength=new Map();
for(const [w,f] of vocabulary)if((f>=2||culinary.has(w))&&w.length>=3){if(!byLength.has(w.length))byLength.set(w.length,[]);byLength.get(w.length).push([w,f])}
// Restricted Damerau-Levenshtein: adjacent swaps, omissions, duplicate letters and substitutions.
function distance(a,b){if(a===b)return 0;let prev=Array.from({length:b.length+1},(_,i)=>i),older=null;for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]!==b[j-1]?1:0));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])cur[j]=Math.min(cur[j],older[j-2]+1)}older=prev;prev=cur}return prev[b.length]}
const explicit=new Map(Object.entries({fraldina:"fraldinha",fraldia:"fraldinha",picania:"picanha",picanhaaa:"picanha",parmediana:"parmegiana",magrarina:"margarina",mussarela:"mussarela",mucarela:"mucarela",mozarela:"mucarela",churrasquera:"churrasqueira",fritadera:"fritadeira",bovinha:"bovina",carnebovina:"carne bovina"}));
function correctWord(w){
 if(explicit.has(w))return explicit.get(w);
 if(w.length<3||vocabulary.has(w)||/^\d+$/.test(w))return w;
 const max=w.length>=7?2:1,candidates=[];
 for(let l=Math.max(3,w.length-max);l<=w.length+max;l++)for(const [v,f] of byLength.get(l)||[]){const d=distance(w,v);if(d>max)continue;const same=w[0]===v[0];if(!same&&d>1)continue;const rank=10*d-(same?1:0)-(culinary.has(v)?3:0)-Math.min(2,Math.log10(f+1));candidates.push({v,d,rank})}
 candidates.sort((a,b)=>a.rank-b.rank||a.v.localeCompare(b.v));
 const a=candidates[0],b=candidates[1];if(!a)return w;
 // Avoid guessing between similarly plausible words. Exact vocabulary always wins above.
 if(b&&a.d===b.d&&b.rank-a.rank<0.8)return w;
 return a.v;
}
const airSecond=new Set(["fryer","frier","fry","frai","fraier","frayer","fray","fryier","fryre","fryr","fayer","frer","frie"]);
const queryCache=new Map();
export function correctQuery(q){
 const norm=qnorm(q);if(queryCache.has(norm))return queryCache.get(norm);
 const words=norm.split(" ").filter(Boolean),out=[];
 for(let i=0;i<words.length;i++){
  const w=words[i],next=words[i+1]||"";
  if((w==="air"||w==="ayr"||w==="aer"||w==="ari"||w==="ar")&&(airSecond.has(next)||next.length>=4&&distance(next,"fryer")<=2)){out.push("air fryer");i++;continue}
  if(w.length>=7&&w.length<=11&&/^[aá][iyr]/.test(w)&&distance(w,"airfryer")<=2){out.push("air fryer");continue}
  out.push(correctWord(w));
 }
 const result=out.join(" ").replace(/\bcarne bovino\b/g,"carne bovina").replace(/\s+/g," ").trim();if(queryCache.size>=128)queryCache.delete(queryCache.keys().next().value);queryCache.set(norm,result);return result;
}
export const beef=["carne bovina","carne","bife","picanha","fraldinha","alcatra","maminha","patinho","contrafile","contra file","costela","coxao","musculo","file mignon","acem","hamburguer","carne moida","rosbife","cupim","lagarto","carne de sol","carne seca","espetinho"];
export function queryGroups(q){let n=correctQuery(q),groups=[];if(/\b(air ?fryer|air ?frier|fritadeira eletrica|fritadeira sem oleo)\b/.test(n)){groups.push(["air fryer","airfryer","fritadeira eletrica","air frier","airfrier","fritadeira sem oleo"]);n=n.replace(/\b(air ?fryer|air ?frier|fritadeira eletrica|fritadeira sem oleo)\b/g," ")}if(/\bcarne bovina\b/.test(n)){groups.push(beef);n=n.replace(/\bcarne bovina\b/g," ")}if(/\bcarne moida\b/.test(n)){groups.push(["carne moida","hamburguer","almondega","quibe"]);n=n.replace(/\bcarne moida\b/g," ")}if(/\bcontra file\b/.test(n)){groups.push(["contra file","contrafile"]);n=n.replace(/\bcontra file\b/g," ")}for(const raw of n.split(" ").filter(w=>w.length>1&&!stop.has(w))){const w=raw.endsWith("s")&&culinary.has(raw.slice(0,-1))?raw.slice(0,-1):raw;groups.push(w==="frango"?["frango","galinha"]:w==="macarrao"?["macarrao","massa","espaguete","penne"]:w==="carne"?beef:w==="fraldinha"?["fraldinha","fraldinhas"]:w==="contrafile"?["contrafile","contra file"]:["mucarela","mussarela","mozzarella"].includes(w)?["mucarela","mussarela","mozzarella","mozarela"]:[w])}return groups}
const has=(s,w)=>(" "+s+" ").includes(" "+w+" ")||(" "+s+" ").includes(" "+w+"s ");
export function queryScore(text,groups){const n=qnorm(text);if(!groups.length||!groups.every(g=>g.some(w=>has(n,w))))return 0;return groups.reduce((s,g)=>s+(has(n,g[0])?4:2),0)}
export function isBeefQuery(q){return /\bcarne bovina\b/.test(correctQuery(q))}
export function beefTitle(title){const n=qnorm(title);return !/\b(suin[oa]s?|porco|tambaqui|peixe|tilapia|bacalhau|salmao|frango|galinha|vegano|vegetariano)\b/.test(n)||/\b(carne bovina|carne moida bovina|hamburguer bovino)\b/.test(n)}
export function matchesRecipe(r,q,groups=queryGroups(q)){if(!queryScore(r.title,groups)&&!queryScore([r.title,r.url,r.category,...(r.ingredients||[])].join(" "),groups))return false;if(!isBeefQuery(q))return true;if(!beefTitle(r.title))return false;const n=qnorm(r.title+" "+(r.ingredients||[]).join(" "));return beef.some(w=>has(n,w))&&!(/\b(suin[oa]s?|porco|tambaqui|tilapia|peixe|frango|galinha|vegetariano|vegano)\b/.test(n)&&! /\b(carne bovina|carne moida|picanha|fraldinha|alcatra|maminha|contrafile|contra file|patinho|coxao|file mignon|acem|rosbife|cupim|lagarto|bife bovino)\b/.test(n))}
export function snapshotMatches(pool,q){const groups=queryGroups(q);return pool.filter(r=>matchesRecipe(r,q,groups)).sort((a,b)=>queryScore(b.title,groups)-queryScore(a.title,groups)||a.title.localeCompare(b.title,"pt-BR"))}
