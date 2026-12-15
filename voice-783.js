export function parseVoice(text){
let s=String(text||"").toLocaleLowerCase("pt-BR").replace(/[“”"!?;]/g," ").replace(/\s+/g," ").trim();
const norm=x=>x.normalize("NFD").replace(/\p{M}/gu,"");let t=norm(s);
const nums={zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100};
const word=Object.keys(nums).sort((a,b)=>b.length-a.length).join("|"),nw="(?:"+word+")(?: e (?:"+word+")){0,2}",integer="(?:\\d+|"+nw+")";
const num=x=>/^\d+$/.test(x)?Number(x):x.split(" e ").reduce((a,w)=>a+(nums[w]??NaN),0);
function cut(m){s=s.slice(0,m.index)+" "+s.slice(m.index+m[0].length);t=norm(s)}
let price=null,qty=null;
const q=new RegExp("\\b("+integer+")\\s*(?:unidades?|unds?|ond|unids?|un|u|pacotes?|caixas?|latas?|garrafas?|potes?|pecas?|bandejas?|frascos?)\\b");const qm=q.exec(t);if(qm){qty=num(qm[1]);cut(qm)}

const patterns=[[/(?:r\$\s*)?(\d+)[,.](\d{2})(?:\s*reais?)?(?!\d)/,m=>+m[1]*100+ +m[2]],[new RegExp("("+integer+")\\s*reais?(?:\\s*(?:e\\s*)?("+integer+")\\s*centavos?)?"),m=>num(m[1])*100+(m[2]?num(m[2]):0)],[new RegExp("("+integer+")\\s*(?:virgula|ponto)\\s*("+integer+")"),m=>num(m[1])*100+num(m[2])],[/r\$\s*(\d+)(?![\d,.])/,m=>+m[1]*100],[new RegExp("("+integer+")\\s*centavos?"),m=>num(m[1])]];
patterns.splice(5,0,[new RegExp("\\b((?:\\d+|"+word+"))\\s+(?:e\\s+)?((?:noventa|oitenta|setenta|sessenta|cinquenta|quarenta|trinta|vinte)(?: e (?:um|dois|tres|quatro|cinco|seis|sete|oito|nove))?|\\d{2})\\b(?!\\s*(?:unidades?|unds?|ond|unid|un|u)\\b)"),m=>num(m[1])*100+num(m[2])],[new RegExp("\\b((?:\\d+|"+word+"))\\s+e\\s+("+integer+")\\b(?!\\s*(?:unidades?|unds?|ond|unid|un|u)\\b)"),m=>num(m[1])*100+num(m[2])]);for(const [re,fn] of patterns){const m=re.exec(t);if(m){if(/^(vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa) e (um|dois|tres|quatro|cinco|seis|sete|oito|nove)$/.test(m[0]))continue;const v=fn(m);if(Number.isFinite(v)){price=v;cut(m);break}}}
if(price===null){const m=/\d+(?:[,.]\d+)?/.exec(t);if(m){const raw=m[0];price=/[,.]/.test(raw)?Math.round(Number(raw.replace(",","."))*100):raw.length>=4?Number(raw):Number(raw)*100;cut(m)}else{const re=new RegExp("\\b("+integer+")\\b","g");let hit;for(const x of t.matchAll(re)){if(!/^(um|uma)$/.test(x[0]))hit=x}if(hit){price=num(hit[0])*100;cut(hit)}}}
if(price!==null){s=s.replace(/\d+(?:[,.]\d+)?/g," ");t=norm(s)}
function trim(){s=s.trim();t=norm(s)}trim();
const prefix=/^(?:(?:oi|ola|entao|agora|olha|o|eu|to|estou|vou|pegando|peguei|pegar|comprando|comprei|quero|adicione|adicionar|coloque|colocar|aqui)\b[\s,:-]*)+/;let m=prefix.exec(t);if(m){s=s.slice(m[0].length);trim()}
if(qty===null){const first=new RegExp("^("+integer+")\\s+").exec(t);if(first){qty=num(first[1]);s=s.slice(first[0].length);trim()}else{const last=new RegExp("\\s+(?:quantidade\\s*(?:de|:)?\\s*|vezes\\s*)("+integer+")\\s*$").exec(t);if(last){qty=num(last[1]);s=s.slice(0,last.index);trim()}}}
m=/^(?:(?:um|uma|de|do|da)\b[\s,:-]*)+/.exec(t);if(m){s=s.slice(m[0].length);trim()}
while((m=/\s+(?:por|a|de|do|da|custando|custa|cada|unitario|unidade|no valor|preco|valor|sao|quantidade|reais|centavos|cada um|cada uma)[\s,:.-]*$/.exec(t))){s=s.slice(0,m.index);trim()}
s=s.replace(/[,;]+/g," ").replace(/\s+/g," ").replace(/^[\s,:.-]+|[\s,:.-]+$/g,"").trim();
return {name:s?s.charAt(0).toUpperCase()+s.slice(1,100):"",price_cents:Number.isSafeInteger(price)&&price>=0&&price<=100000000?price:null,qty:Number.isFinite(qty)&&qty>0&&qty<=100000?qty:1};
}