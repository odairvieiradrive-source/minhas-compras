import {lexicon} from "./recipe-lexicon-7100.js";
// Query intent is matched against published recipe metadata, never against shopping history.
export const qnorm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const stop=new Set("receita receitas de da do das dos e a o as os com na no em para um uma facil rapida delicioso deliciosa como fazer preparar".split(" "));
// Correct only search terms, never inventory names or the actual recipe ingredients.
const culinary=new Set("fraldinha picanha alcatra maminha patinho contrafile costela coxao musculo file mignon acem hamburguer rosbife cupim lagarto bovina bovino suina suino carne bife frango galinha peixe tilapia bacalhau salmao pernil lombo calabresa camarao macarrao espaguete lasanha nhoque risoto chocolate brigadeiro pudim abacaxi maracuja margarina manteiga mussarela mucarela mozzarella parmesao parmegiana batata cebola alho abobrinha berinjela quiabo mandioca mandioquinha aipim inhame tomate cenoura brocolis couve couveflor repolho pimentao pimenta coentro cheiroverde feijao arroz acucar farinha fermento creme leite condensado fritadeira eletrica churrasqueira churrasqueira assado assada frito frita grelhado grelhada cozido cozida empanado empanada forno panela pressao recheado recheada recheio rechear rocambole enrolado enrolada role polpetone almondega cordon bleu linguica panceta peixe atum peru chester sobremesa salada torta bolo pao pastel pizza omelete maionese estrogonofe strogonoff farofa churrasco air fryer".split(" "));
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
export const beef=["carne bovina","carne","bife","picanha","fraldinha","alcatra","maminha","patinho","contrafile","contra file","costela","coxao","musculo","file mignon","acem","hamburguer","carne moida","rosbife","cupim","lagarto","carne de sol","carne seca","espetinho","entrecot","almondega","polpetone","kafta","quibe","bife a role"];
const poultry=["frango","galinha","aves","peru","chester","coxa","sobrecoxa","tulipa","asa","peito de frango"];
const pork=["carne suina","carne de porco","porco","suino","suina","lombo","pernil","panceta","costelinha","linguica","bisteca","bacon"];
const seafood=["peixe","tilapia","bacalhau","salmao","atum","tambaqui","sardinha","pescada","merluza","camarao","pintado","dourado"];
const meat=[...new Set([...beef,...poultry,...pork,...seafood])];
const stuffed=["recheado","recheada","recheio","rechear","recheie","rocambole","enrolado","enrolada","enroladinho","bife a role","role","polpetone","cordon bleu","involtini","roulade","rolinho"];
const coated=["empanado","empanada","a milanesa","milanesa","empanar","empane","empanamento"];
const rolled=["enrolado","enrolada","enroladinho","rocambole","bife a role","role","rolinho","involtini","roulade"];
const methods=[["air fryer","airfryer","fritadeira eletrica","air frier","airfrier","fritadeira sem oleo"],["panela de pressao","na pressao","sob pressao"],["forno","assado no forno","assada no forno"],["churrasqueira","na brasa","na grelha","churrasco"],["micro ondas","microondas"],["vapor","banho maria"]];
const concepts=[
 [/(?:carne[s]? bovina[s]?|carne de boi|carne de vaca)/g,beef],
 [/(?:carne[s]? suina[s]?|carne de porco|carne de suino)/g,pork],
 [/(?:carne de frango|carne de galinha|carne de ave[s]?)/g,poultry],
 [/(?:carne moida|carne picada moida)/g,["carne moida","hamburguer","almondega","quibe","kafta","polpetone"]],
 [/(?:contra file)/g,["contrafile","contra file"]],
 [/(?:rechead[oa]s?|recheios?|rechear)/g,stuffed],
 [/(?:enrolad[oa]s?|enroladinhos?)/g,rolled],
 [/(?:empanad[oa]s?|a milanesa)/g,coated],
 [/(?:carne[s]?)/g,meat],
 [/(?:frango|galinha)/g,["frango","galinha"]],
 [/(?:macarrao|espaguete)/g,["macarrao","massa","espaguete","penne","talharim","fettuccine","fusilli"]],
 [/(?:mandioca|aipim|macaxeira)/g,["mandioca","aipim","macaxeira"]],
 [/(?:mucarela|mussarela|mozzarella|mozarela)/g,["mucarela","mussarela","mozzarella","mozarela"]],
 [/(?:estrogonofe|strogonoff|strogonofe)/g,["estrogonofe","strogonoff","strogonofe"]],
 [/(?:sobremesas?|doces?)/g,["sobremesa","doce","bolo","pudim","mousse","brigadeiro","pave","torta doce","sorvete","creme","manjar","quindim"]]
];
export function queryGroups(q){
 let n=correctQuery(q),groups=[];
 const add=(regex,aliases)=>{const r=new RegExp("\\b(?:"+regex.source+")\\b","g");if(r.test(n)){groups.push(aliases);n=n.replace(r," ");}};
 for(const g of methods)add(new RegExp(g.map(x=>x.replace("air fryer","air ?fryer")).join("|")),g);
 for(const [r,g] of concepts)add(r,g);
 for(const raw of n.split(" ").filter(w=>w.length>1&&!stop.has(w))){const w=raw.endsWith("s")&&culinary.has(raw.slice(0,-1))?raw.slice(0,-1):raw;groups.push([w])}
 return groups;
}
const has=(s,w)=>(" "+s+" ").includes(" "+w+" ")||(" "+s+" ").includes(" "+w+"s ");
const hits=(n,g)=>g.some(w=>has(n,w));
export function queryScore(text,groups){const n=qnorm(text);if(!groups.length||!groups.every(g=>hits(n,g)))return 0;return groups.reduce((s,g)=>s+(has(n,g[0])?4:2),0)}
export function isBeefQuery(q){return /\b(carne[s]? bovina[s]?|carne de boi|carne de vaca)\b/.test(correctQuery(q))}
export function beefTitle(title){const n=qnorm(title);return !/\b(suin[oa]s?|porco|tambaqui|peixe|tilapia|bacalhau|salmao|frango|galinha|vegano|vegetariano)\b/.test(n)||/\b(carne bovina|carne moida bovina|hamburguer bovino)\b/.test(n)}
function mainMeat(r){const t=qnorm(r.title),ingredients=qnorm((r.ingredients||[]).join(" "));if(/^(?:receita de )?(?:batata|abobrinha|berinjela|batatas|pao|pizza|massa|lasanha|torta|pastel|rabanada|crepe|panqueca|cogumelo|tomate|pimentao|escondidinho|salada)\b/.test(t))return false;return hits(t,meat)||(/\b(rocambole|polpetone|cordon bleu|almondega|role|involtini|rolinho)\b/.test(t)&&hits(ingredients,meat))}
export function matchesRecipe(r,q,groups=queryGroups(q)){
 const title=qnorm(r.title),base=qnorm([r.title,r.url,r.category,...(r.ingredients||[])].join(" ")),preparation=qnorm([r.title,r.url,...(r.methods||[]),...(r.steps||[]),...(r.snapshotSteps||[])].join(" "));
 if(!groups.length||!groups.every(g=>methods.includes(g)?hits(preparation,g):(g===stuffed||g===coated||g===rolled)?hits(base,g)||hits(preparation,g)||hits(qnorm((r.techniques||[]).join(" ")),g):hits(base,g)))return false;
 if(groups.includes(stuffed)&&groups.some(g=>g===meat||g===beef||g===pork||g===poultry||g.some(w=>meat.includes(w)))&&!mainMeat(r))return false;
 if(!isBeefQuery(q))return true;if(!beefTitle(r.title))return false;
 const n=qnorm(r.title+" "+(r.ingredients||[]).join(" "));return beef.some(w=>has(n,w))&&!(/\b(suin[oa]s?|porco|tambaqui|tilapia|peixe|frango|galinha|vegetariano|vegano)\b/.test(n)&&! /\b(carne bovina|carne moida|picanha|fraldinha|alcatra|maminha|contrafile|contra file|patinho|coxao|file mignon|acem|rosbife|cupim|lagarto|bife bovino)\b/.test(n))
}
// Prioritize title matches; also inspect pages whose dish matches but method is stated only in the instructions.
export function candidateScore(text,groups,fromSearch=false){
 const n=qnorm(text),matched=groups.filter(g=>hits(n,g)),nonMethod=groups.filter(g=>!methods.includes(g));
 if(matched.length===groups.length)return 100+queryScore(n,groups);
 if(nonMethod.length&&nonMethod.every(g=>hits(n,g)))return 45+matched.length*3;
 if(fromSearch&&matched.length>0&&matched.length>=Math.max(1,groups.length-1))return 15+matched.length*3;
 return 0;
}
export function searchVariants(q){
 const n=correctQuery(q),g=queryGroups(n),method=g.find(x=>methods.includes(x))?.[0]||"",out=[n];
 if(g.includes(stuffed)&&g.includes(meat)){out.push("rocambole de carne "+method,"frango recheado "+method,"linguica recheada "+method,"bife recheado "+method,"lombo recheado "+method,"almondega recheada "+method)}
 else if(g.includes(stuffed)){const food=g.filter(x=>x!==stuffed&&!methods.includes(x)).map(x=>x[0]).join(" ");out.push(food+" rocambole "+method,food+" recheado "+method)}
 else if(g.includes(beef)){out.push("bife "+method,"carne moida "+method,"picanha "+method)}
 else {const alt=g.map(x=>x===meat?"carne":x[0]).join(" ");if(alt!==n)out.push(alt)}
 return [...new Set(out.map(x=>x.trim()).filter(Boolean))];
}
export function snapshotMatches(pool,q){const groups=queryGroups(q);return pool.filter(r=>matchesRecipe(r,q,groups)).sort((a,b)=>candidateScore(b.title,groups)-candidateScore(a.title,groups)||a.title.localeCompare(b.title,"pt-BR"))}
