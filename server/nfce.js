// Shared NFC-e extraction. No external scripts, arbitrary URL fetches or customer identity extraction.
const stop=(msg,status=422)=>{throw Object.assign(Error(msg),{status})};
const clean=s=>String(s??"").replace(/<[^>]*>/g," ").replace(/&(#x[\da-f]+|#\d+|amp|nbsp|lt|gt|quot|apos);/gi,(_,v)=>{if(v[0]==="#"){const n=v[1].toLowerCase()==="x"?parseInt(v.slice(2),16):Number(v.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):" "}return {amp:"&",nbsp:" ",lt:"<",gt:">",quot:'"',apos:"'"}[v.toLowerCase()]||" "}).replace(/\s+/g," ").trim();
const norm=s=>clean(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const decimal=s=>{let a=clean(s).replace(/R\$\s*/i,"").trim();if(!/^\d+(?:[.,]\d+)*$/.test(a))return NaN;if(a.includes(","))a=a.replaceAll(".","").replace(",",".");return Number(a)};
const cents=s=>Math.round(decimal(s)*100);
const validNum=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
export function validKey(k){if(!/^\d{44}$/.test(k)||k.slice(20,22)!=="65")return false;let sum=0;for(let i=42,w=2;i>=0;i--){sum+=Number(k[i])*w;w=w===9?2:w+1}return Number(k[43])===(11-sum%11>=10?0:11-sum%11)}
export function fiscalURL(raw){
 let u;try{u=new URL(String(raw).trim().replace(/^www\./i,"https://www."))}catch{stop("Informe o link completo do QR Code da NFC-e.")}
 if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.port||u.hash||!["www.sefaz.mt.gov.br","sefaz.mt.gov.br"].includes(u.hostname)||!/^\/(?:nfce|nfe\/portal)\/consultanfce\/?$/i.test(u.pathname))stop("Consulta automática disponível para QR Code oficial da SEFAZ de Mato Grosso.");
 const p=u.searchParams.get("p")||u.searchParams.get("chNFe")||"";const key=p.split("|")[0];
 if(!validKey(key)||!key.startsWith("51")||p.length>600||!/^\d{44}(?:\|[A-Za-z0-9+/=._-]+)*$/.test(p))stop("QR Code fiscal inválido ou incompleto.");
 if(u.searchParams.has("p")&&p.split("|")[2]!=="1")stop("Documento de homologação ou QR Code inválido.");
 u.protocol="https:";u.hostname="www.sefaz.mt.gov.br";u.search="";u.searchParams.set(p.includes("|")?"p":"chNFe",p);return {url:u.href,key};
}
function row(name,qty,unit,unitPrice,total,code=""){
 name=clean(name);qty=decimal(qty);unit=clean(unit).slice(0,12);unitPrice=cents(unitPrice);total=cents(total);
 if(!name||name.length>250||!Number.isFinite(qty)||qty<=0||qty>100000||!validNum(total))return null;
 return {name,qty,unit,unitCents:validNum(unitPrice)?unitPrice:Math.round(total/qty),cents:total,code:clean(code).slice(0,60)};
}
function tag(s,n){return s.match(new RegExp("<(?:[\\w]+:)?"+n+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w]+:)?"+n+">","i"))?.[1]||""}
function finish(rows,meta){if(!rows.length)stop("O portal não retornou itens detalhados. Importe o XML ou fotografe o cupom.");if(rows.length>500)stop("Cupom muito grande; use a importação por foto.");
 const subtotal=rows.reduce((a,r)=>a+r.cents,0),total=validNum(meta.total)?meta.total:subtotal;
 return {...meta,rows,subtotal,total,complete:validNum(meta.total)&&(!meta.count||meta.count===rows.length)&&Math.abs(subtotal-(validNum(meta.gross)?meta.gross:total))<=Math.max(1,rows.length)};
}
export function parseXML(xml){if(typeof xml!=="string"||xml.length>2000000||/<!DOCTYPE|<!ENTITY/i.test(xml))stop("XML inválido.");
 const inf=xml.match(/<(?:\w+:)?infNFe\b[^>]*\bId=["']NFe(\d{44})["'][^>]*>([\s\S]*?)<\/(?:\w+:)?infNFe>/i);
 if(!inf||!validKey(inf[1])||clean(tag(tag(inf[2],"ide"),"mod"))!=="65")stop("O arquivo não é uma NFC-e válida.");
 const rows=[];for(const d of inf[2].matchAll(/<(?:\w+:)?det\b[^>]*>([\s\S]*?)<\/(?:\w+:)?det>/gi)){const p=tag(d[1],"prod"),r=row(tag(p,"xProd"),tag(p,"qCom"),tag(p,"uCom"),tag(p,"vUnCom"),tag(p,"vProd"),tag(p,"cProd"));if(!r)stop("Há item ilegível no XML.");rows.push(r)}
 const tot=tag(inf[2],"ICMSTot"),date=clean(tag(tag(inf[2],"ide"),"dhEmi")).slice(0,10);
 return finish(rows,{key:inf[1],merchant:clean(tag(tag(inf[2],"emit"),"xNome")).slice(0,120),date:/^\d{4}-\d{2}-\d{2}$/.test(date)?date:"",total:cents(tag(tot,"vNF")),gross:cents(tag(tot,"vProd")),discount:cents(tag(tot,"vDesc"))||0,source:"xml",count:rows.length});
}
function cls(s,n){const m=s.match(new RegExp("<(?:span|div|td)\\b[^>]*class=['\"][^'\"]*\\b"+n+"\\b[^'\"]*['\"][^>]*>([\\s\\S]*?)<\\/(?:span|div|td)>","i"));return clean(m?.[1]||"")}
const after=(s,re)=>clean(s).match(re)?.[1]||"";
export function parseFiscalHTML(html,key){
 if(typeof html!=="string"||html.length>2000000)stop("Resposta fiscal muito grande.");
 html=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ");
 const flat=clean(html),n=norm(flat);
 if(/captcha|recaptcha|verifique que voce|acesso negado/.test(n)&&!/<tr\b/i.test(html))stop("A SEFAZ exige confirmação humana. Abra o portal e importe o XML ou foto.");
 if(/nota fiscal cancelada|nfce cancelada|documento cancelado|nfc-e cancelada/.test(n))stop("A NFC-e consta como cancelada.");
 let rows=[],head=null;
 for(const part of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const s=part[1],cells=[...s.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x=>clean(x[1])),ns=cells.map(norm);
  const name=cls(s,"txtTit");if(name){const r=row(name,after(cls(s,"Rqtd"),/(\d[\d.,]*)/),after(cls(s,"RUN"),/:\s*(.+)$/),after(cls(s,"RvlUnit"),/(\d[\d.,]*)/),cls(s,"valor"),after(cls(s,"RCod"),/([\w.-]+)\)?$/));if(r)rows.push(r);continue}
  const ix={name:ns.findIndex(x=>/descri[cç]ao|produto|mercadoria/.test(x)),qty:ns.findIndex(x=>/^(qtd|qtde|quantidade)/.test(x)),unit:ns.findIndex(x=>/^(un|und|unidade)\.?$/.test(x)),price:ns.findIndex(x=>/^(vl\.?|valor|preco)\s*(unit|un)/.test(x)),total:ns.findIndex(x=>/^(vl\.?|valor)\s*total|^total$/.test(x)),code:ns.findIndex(x=>/^cod/.test(x))};
  if(ix.name>=0&&ix.qty>=0&&ix.total>=0){head=ix;continue}
  if(head&&cells.length>Math.max(head.name,head.qty,head.total)){const r=row(cells[head.name],cells[head.qty],cells[head.unit],cells[head.price],cells[head.total],cells[head.code]);if(r)rows.push(r)}
 }
 const total=after(flat,/valor\s+a\s+pagar\s*[:R$ ]*([\d.]+,\d{2})/i)||after(flat,/(?:valor\s+total\s+da\s+nota|valor\s+total\s+r\$)\s*[:R$ ]*([\d.]+,\d{2})/i);
 const gross=after(flat,/(?:valor\s+total\s+r\$|valor\s+total\s+dos\s+produtos)\s*[:R$ ]*([\d.]+,\d{2})/i);
 const discount=after(flat,/(?:valor\s+(?:dos?\s+)?descontos?)\s*[:R$ ]*([\d.]+,\d{2})/i);
 const count=Number(after(flat,/(?:qtde\.?|quantidade)\s+total\s+de\s+itens\s*:\s*(\d+)/i))||0;
 const dm=flat.match(/(?:emiss[aã]o|emitida em)\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i),date=dm?dm[3]+"-"+dm[2]+"-"+dm[1]:"";
 const merchant=cls(html,"txtTopo")||after(flat,/(?:emitente|raz[aã]o social)\s*:\s*(.{3,120}?)(?=\s+(?:CNPJ|Endere[cç]o|IE)\b)/i);
 return finish(rows,{key,merchant:merchant.slice(0,120),date,source:"sefaz",total:cents(total),gross:cents(gross),discount:cents(discount)||0,count});
}
export async function consultFiscal(raw,fetcher=fetch){
 const {url,key}=fiscalURL(raw);let response;
 try{response=await fetcher(url,{redirect:"manual",signal:AbortSignal.timeout(15000),headers:{Accept:"text/html,application/xhtml+xml,application/xml"}})}catch{stop("Não foi possível consultar a SEFAZ por HTTPS. Abra o portal oficial ou importe XML/foto.",502)}
 if(response.status>=300&&response.status<400){let next;try{next=new URL(response.headers.get("location"),url)}catch{stop("Redirecionamento fiscal não reconhecido.");}
  if(next.protocol!=="https:"||!["www.sefaz.mt.gov.br","sefaz.mt.gov.br"].includes(next.hostname)||next.username||next.password||next.port||!/^\/(nfce|nfe\/portal)\//i.test(next.pathname))stop("O portal exige consulta interativa. Abra a NFC-e.");
  response=await fetcher(next.href,{redirect:"manual",signal:AbortSignal.timeout(15000),headers:{Accept:"text/html,application/xhtml+xml,application/xml"}});
 }
 if(!response.ok)stop("A SEFAZ não disponibilizou a consulta automática (HTTP "+response.status+").",502);
 const reader=response.body.getReader(),chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000){await reader.cancel();stop("Resposta fiscal muito grande.")}chunks.push(value)}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 const type=response.headers.get("content-type")||"",html=new TextDecoder(/iso-8859-1|windows-1252/i.test(type)?"windows-1252":"utf-8").decode(bytes);
 const result=/<(?:\w+:)?infNFe\b/i.test(html)?parseXML(html):parseFiscalHTML(html,key);
 if(result.key!==key)stop("O documento retornado não corresponde ao QR Code.");
 return {...result,url};
}
