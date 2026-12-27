// Estimate household inventory, not safe consumption dates or nutrition/serving recommendations.
export const DAY=86400000;
const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9.,]+/g," ").trim();
export const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const addDays=(at,n)=>dateKey(new Date(at+Math.round(n*DAY)));
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export const householdSize=data=>Number.isInteger(data?.house)&&data.house>=1&&data.house<=50?data.house:2;
// Days per typical purchased package for two people: editable planning assumptions,
// not quantities anyone should eat. Review days are reminders to check labels,
// never inferred expiration dates.
const rules=[
 {re:/\b(sabao|detergente|desinfetante|amaciante|limpador|agua sanitaria)\b/,days:24,review:90,kind:"Limpeza",icon:"🧼",size:500,measure:"ml"},
 {re:/\b(shampoo|condicionador|sabonete|creme dental|pasta dental|papel higienico|desodorante|fralda)\b/,days:24,review:90,kind:"Higiene",icon:"🧴"},
 {re:/\b(balde|vassoura|panela|talher|prato|copo|lampada|pilha|escova de cabelo)\b/,days:null,review:null,kind:"Utensílios",icon:"📦",durable:true},
 {re:/\b(milho|ervilha|palmito|azeitona|atum|sardinha|seleta|conserva|enlatad[oa])\b(?!.*\b(fresco|verde|espiga|congelado)\b)|\b(milho|ervilha)\s+verde\s+(?:em conserva|lata|latinha)\b/,days:14,review:90,kind:"Conservas",icon:"🥫",size:170,measure:"g"},
 {re:/\b(leite condensado|creme de leite|leite em po|molho de tomate|extrato de tomate)\b/,days:14,review:60,kind:"Mantimentos",icon:"🥫"},
 {re:/\b(arroz)\b/,days:30,review:60,kind:"Mantimentos",icon:"🍚",size:5000,measure:"g"},
 {re:/\b(feijao|lentilha|grao de bico)\b/,days:14,review:60,kind:"Mantimentos",icon:"🫘",size:1000,measure:"g"},
 {re:/\b(macarrao|farinha|trigo|aveia|fuba|amido|tapioca)\b/,days:14,review:45,kind:"Mantimentos",icon:"🍝",size:500,measure:"g"},
 {re:/\b(acucar|sal|cafe|oleo|azeite|vinagre|tempero|pimenta)\b/,days:35,review:60,kind:"Mantimentos",icon:"🧂",size:500,measure:"g"},
 {re:/\b(leite uht|leite longa vida|leite integral|leite desnatado|leite semidesnatado|leite)\b/,days:3,review:0,kind:"Laticínios",icon:"🥛",size:1000,measure:"ml",perishable:true},
 {re:/\b(queijo|mussarela|mu[cç]arela|iogurte|requeijao|manteiga|margarina|presunto|mortadela)\b/,days:7,review:0,kind:"Geladeira",icon:"🧀",perishable:true},
 {re:/\b(ovo|ovos)\b/,days:7,review:0,kind:"Proteínas",icon:"🥚",size:12,measure:"un",perishable:true},
 {re:/\b(carne|fraldinha|costela|frango|peixe|picanha|chester|linguica|bife|alcatra|patinho|lombo|pernil|cox[aã]o|musculo|file|camarao|hamburguer)\b/,days:4,review:0,kind:"Carnes e proteínas",icon:"🥩",size:1000,measure:"g",perishable:true},
 {re:/\b(banana|tomate|batata|cebola|abacaxi|laranja|alho|maca|alface|cenoura|hortela|limao|uva|mamao|manga|brocolis|couve|verdura|fruta|abobrinha|pepino|melancia|milho|ervilha)\b/,days:5,review:0,kind:"Hortifrúti",icon:"🥬",perishable:true},
 {re:/\b(pao|bolo|salgado|torta)\b/,days:3,review:0,kind:"Padaria",icon:"🥖",perishable:true},
 {re:/\b(biscoito|bolacha|gelatina|chocolate|cereal|suco|refrigerante|agua mineral)\b/,days:7,review:30,kind:"Lanches e bebidas",icon:"🍪"},
];
export function productRule(name){const n=norm(name);
 // Fresh corn, frozen products and unlabeled grain must not get canned-food treatment.
 const canned=/\b(lata|latinha|conserva|enlatad[oa]|sache)\b/.test(n);
 const rule=(canned&&/\b(milho|ervilha|palmito|azeitona|atum|sardinha|seleta)\b/.test(n)?rules[3]:null)||rules.find(x=>x.re.test(n)&&!(x.kind==="Conservas"&&!canned))||{days:null,review:7,kind:"Outros",icon:"📦"};
 let factor=1;
 if(rule.size){const m=n.match(/\b(\d+(?:[,.]\d+)?)\s*(kg|g|ml|l|un|unidades?)\b/);if(m){let qty=Number(m[1].replace(",",".")),unit=m[2];if(unit==="kg"){qty*=1000;unit="g"}if(unit==="l"){qty*=1000;unit="ml"}if(unit.startsWith("un"))unit="un";if(unit===rule.measure&&qty>0)factor=Math.min(10,Math.max(.1,qty/rule.size))}}
 return {...rule,days:rule.days==null?null:rule.days*factor};
}
const median=arr=>{const a=arr.slice().sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
function purchaseDays(rows){const byDay=new Map();for(const r of rows){const d=dateKey(new Date(r.archived)),old=byDay.get(d);if(old){old.qty+=r.qty;old.at=Math.min(old.at,r.archived)}else byDay.set(d,{qty:r.qty,at:r.archived})}return [...byDay.values()].sort((a,b)=>a.at-b.at)}
export function consumptionRate(rows,rule,people,override){
 if(finite(override?.daysPerUnit,0.1,3650)){const base=finite(override.ratePeople,1,50)?override.ratePeople:people;return {daily:people/base/override.daysPerUnit,source:"manual"}}
 if(rule.durable)return {daily:0,source:"durável"};
 const prior=rule.days?people/(2*rule.days):null,p=purchaseDays(rows).slice(-10),rates=[];
 for(let i=1;i<p.length;i++){const days=(p[i].at-p[i-1].at)/DAY;if(days>=2&&days<=180)rates.push(p[i-1].qty/days)}
 // Single repeat can be a stock-up. Require two full intervals to learn.
 if(rates.length>=2){const learned=median(rates),weight=Math.min(.85,.55+(rates.length-2)*.1);const bounded=prior?Math.min(prior*6,Math.max(prior/6,learned)):learned;return {daily:prior?(1-weight)*prior+weight*bounded:bounded,source:"histórico"}}
 return {daily:prior,source:prior?"referência":"sem dados"};
}
export function estimatePantry(history,data,normalizer=norm,now=Date.now()){
 const people=householdSize(data),map=new Map();
 for(const x of history||[]){if(!x?.name||!finite(Number(x.qty),.0001,100000)||!finite(Number(x.archived),1,now+DAY))continue;const k=normalizer(x.name);if(!k)continue;if(!map.has(k))map.set(k,{name:x.name,rows:[]});map.get(k).rows.push({...x,qty:Number(x.qty),archived:Number(x.archived)})}
 for(const [k,v] of Object.entries(data||{}))if(k.startsWith("p:")&&v&&v.name&&!map.has(k.slice(2)))map.set(k.slice(2),{name:v.name,rows:[]});
 const result=[];
 for(const [k,item] of map){
  const override=data?.["p:"+k]||{},rows=item.rows.sort((a,b)=>a.archived-b.archived),rule=productRule(item.name),rate=consumptionRate(rows,rule,people,override),anchor=finite(override.at,1,now+DAY)&&finite(override.qty,0,100000)?override.at:0;
  let lots=[],last=0;const consume=at=>{if(last&&rate.daily>0){let need=Math.max(0,at-last)/DAY*rate.daily;for(const l of lots){const n=Math.min(l.qty,need);l.qty-=n;need-=n;if(need<=0)break}lots=lots.filter(l=>l.qty>.00001)}last=at};
  const lot=(qty,at,expiry="",reviewDays=rule.review,storedReview="")=>({qty,at,expiry,review:expiry?"":storedReview||(reviewDays==null?"":addDays(at,reviewDays))});
  if(anchor){last=anchor;if(override.qty>0)lots.push(lot(override.qty,anchor,override.expiry||"",rule.review,override.reviewDate||""))}
  for(const x of rows){if(anchor&&x.archived<=anchor)continue;if(rate.daily==null&&!anchor&&lots.length&&dateKey(new Date(x.archived))!==dateKey(new Date(lots.at(-1).at)))lots=[];consume(x.archived);lots.push(lot(x.qty,x.archived))}
  consume(now);const qty=lots.reduce((a,l)=>a+l.qty,0),daysLeft=rate.daily>0?qty/rate.daily:null,expiry=lots.map(l=>l.expiry).filter(Boolean).sort()[0]||"",review=lots.map(l=>l.review).filter(Boolean).sort()[0]||"";
  const needsExpiry=!!expiry&&expiry<=addDays(now,3),needsReview=!!review&&review<=dateKey(new Date(now));
  // Manual confirmation of a prior count is not confirmation of subsequent predicted quantities.
  result.push({id:k,name:override.name||item.name,qty:Math.round(qty*100)/100,at:anchor,latest:rows.at(-1)?.archived||anchor,expiry,review,needsExpiry,needsReview,daysLeft:daysLeft==null?null:Math.ceil(daysLeft),low:qty<=.01||daysLeft!=null&&daysLeft<=3,daily:rate.daily,source:rate.source,rule,daysPerUnit:override.daysPerUnit??null,ratePeople:override.ratePeople??people,confirmed:!!anchor&&now-anchor<DAY&&!(rows.at(-1)?.archived>anchor),lots:lots.length,everQty:rows.reduce((a,r)=>a+r.qty,0)});
 }
 return result;
}
