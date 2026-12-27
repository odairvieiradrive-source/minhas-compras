import {fiscalURL,parseXML} from "./server/nfce.js";
const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
const brl=n=>(n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const btn=(s,fn)=>Object.assign(el("button",s),{onclick:fn,type:"button"});
const field=(s,x)=>{const l=el("label",s);l.append(x);return l};
const input=(type,value="")=>Object.assign(el("input"),{type,value});
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const nameKey=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function load(src,global){if(window[global])return Promise.resolve(window[global]);return new Promise((resolve,reject)=>{const s=el("script");s.src=src;s.onload=()=>resolve(window[global]);s.onerror=()=>reject(Error("Leitor indisponível. Tente colar o link."));document.head.append(s)})}
export function openReceipts({body,ctx,data,history,put,draw,active,receiptLines,checkout=false}){
 const photoInput=input("file"),camera=input("file"),xml=input("file"),link=input("url"),merchant=input("text"),date=input("date",day()),raw=el("textarea"),note=el("p"),review=el("section"),result=el("section"),manual=el("details");
 photoInput.accept=camera.accept="image/*";camera.setAttribute("capture","environment");xml.accept=".xml,text/xml,application/xml";link.placeholder="Link do QR Code da NFC-e";raw.placeholder="Arroz 5 kg 24,90";note.setAttribute("role","status");review.className="home-category";result.className="home-receipt-result";
 let receipt=null,photo="",working=false,seq=0;
 const setNote=t=>{if(active())note.textContent=t};
 const setReceipt=r=>{if(!active())return;receipt=r;merchant.value=r.merchant||"";if(r.date)date.value=r.date;raw.value=r.rows.map(x=>x.name+" "+(x.cents/100).toFixed(2).replace(".",",")).join("\n");render()};
 async function fiscal(){if(working||!active())return;let parsed;try{parsed=fiscalURL(link.value)}catch(e){setNote(e.message);return}working=true;const id=++seq;setNote("Consultando a SEFAZ e importando os produtos…");receipt=null;review.replaceChildren();result.replaceChildren();
 try{const r=await ctx.api("nfceImport",{url:parsed.url});if(id!==seq||!active())return;if(!r.rows?.length||r.key!==parsed.key)throw Error("Documento sem itens detalhados.");setReceipt(r);setNote(r.complete?"Itens importados da SEFAZ. Confira os valores antes de guardar.":"Dados recebidos, mas o total ou a quantidade de itens não confere. Revise o cupom original.")}
 catch(e){setNote((e.message||"Consulta indisponível.")+" Abra a NFC-e ou use o XML/foto do cupom.");manual.open=true}finally{working=false}}
 const actions=el("div");actions.className="home-tools";actions.append(btn("📷 Ler QR Code",()=>camera.click()),btn("🖼 Escolher foto",()=>photoInput.click()),btn("📄 Importar XML",()=>xml.click()));for(const i of [camera,photoInput,xml])i.hidden=true;
 body.append(el("p","Leia o QR Code do cupom para trazer os produtos, quantidades e valores da NFC-e de Mato Grosso."),actions,camera,photoInput,xml,field("Link do QR Code",link),btn("Importar NFC-e",fiscal),note);
 link.onchange=()=>{if(link.value.trim())void fiscal()};
 const open=btn("Abrir portal oficial",()=>{try{window.open(fiscalURL(link.value).url,"_blank","noopener,noreferrer")}catch(e){setNote(e.message)}});
 manual.className="home-editor";manual.append(el("summary","Outras formas de importar"),open,field("Texto dos itens do cupom",raw),btn("Conferir texto",()=>{if(working)return;const rows=receiptLines(raw.value);if(!rows.length){setNote("Informe os produtos e os totais, um por linha.");return}setReceipt({rows,total:rows.reduce((a,x)=>a+x.cents,0),source:"texto",complete:false,merchant:merchant.value,date:date.value});setNote("Leitura manual: confira cada item no original.")}));body.append(manual,field("Mercado",merchant),field("Data da compra",date),result,review);
 xml.onchange=async()=>{if(!xml.files[0]||working)return;try{if(xml.files[0].size>2000000)throw Error("XML muito grande.");const r=parseXML(await xml.files[0].text());setReceipt(r);setNote("XML importado. Confira e guarde o comprovante.")}catch(e){setNote(e.message)}};
 async function imageRead(file){if(!file||working||!active())return;working=true;receipt=null;photo="";result.replaceChildren();review.replaceChildren();let worker;try{
 setNote("Lendo QR Code no aparelho…");const bitmap=await createImageBitmap(file),canvas=el("canvas"),scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const g=canvas.getContext("2d");g.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 for(const q of [.7,.45,.25,.1]){photo=canvas.toDataURL("image/jpeg",q);if(photo.length<270000)break}if(photo.length>270000)photo="";
 let code="";try{if(window.BarcodeDetector){const detector=new BarcodeDetector({formats:["qr_code"]});code=(await detector.detect(canvas))[0]?.rawValue||""}}catch{}
 if(!code){try{const qr=await load("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js","jsQR"),px=g.getImageData(0,0,canvas.width,canvas.height);code=qr(px.data,px.width,px.height,{inversionAttempts:"attemptBoth"})?.data||""}catch{}}
 if(!active())return;if(code){try{link.value=fiscalURL(code).url;working=false;await fiscal();if(receipt)return}catch(e){setNote(e.message)}}
 working=true;setNote("Consulta pelo QR indisponível. Tentando ler o texto da foto…");const T=await load("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js","Tesseract");worker=await T.createWorker("por");const out=await worker.recognize(file);if(!active())return;raw.value=out.data.text;manual.open=true;setNote("Revise o texto reconhecido antes de guardar. Para importar a lista completa, prefira o QR Code ou XML.");
 }catch(e){setNote(e.message||"Não consegui ler a foto.")}finally{working=false;await worker?.terminate()}}
 photoInput.onchange=()=>void imageRead(photoInput.files[0]);camera.onchange=()=>void imageRead(camera.files[0]);
 const select=el("select");const choices=new Map();choices.set("current",{label:"Carrinho atual",rows:()=>ctx.items().filter(x=>x.done)});
 const groups=new Map();for(const x of checkout?[]:(history||[])){const k=x.lid+"|"+x.archived;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 for(const [k,rows] of [...groups].slice(0,40)){choices.set(k,{label:day(new Date(rows[0].archived))+" · "+(rows[0].list_name||"Compra finalizada")+" · "+rows.length+" itens",rows:()=>rows})}
 for(const [k,v] of choices){const o=el("option",v.label);o.value=k;select.append(o)}select.onchange=()=>render();
 function render(){if(!receipt||!active())return;result.replaceChildren();review.replaceChildren();const rows=receipt.rows;
 result.append(el("h3",rows.length+" produtos · "+brl(receipt.total)),el("p",receipt.source==="sefaz"?"Fonte: portal SEFAZ-MT":receipt.source==="xml"?"Fonte: XML fiscal fornecido":"Fonte: texto revisado"));
 if(!receipt.complete)result.append(el("p","Importação não verificada como completa. Confira todos os itens e o total."));
 if(receipt.discount)result.append(el("p","Desconto no cupom: "+brl(receipt.discount)));
 for(const x of rows){const r=el("div");r.className="home-item";const info=el("div");info.className="home-item-info";info.append(el("b",x.name),el("small",x.qty!=null?x.qty+" "+(x.unit||"")+" × "+brl(x.unitCents):"Quantidade não identificada"));r.append(info,el("strong",brl(x.cents)));result.append(r)}
 review.append(el("h3","Conferir compra"));if(!checkout)review.append(field("Comparar com",select));
 const cart=choices.get(select.value)?.rows()||[],sum=new Map(),fiscalSum=new Map();
 for(const x of cart){const k=nameKey(x.name);const a=sum.get(k)||{name:x.name,cents:0,qty:0,items:[]};a.cents+=Math.round(x.qty*x.price);a.qty+=Number(x.qty);a.items.push(x);sum.set(k,a)}
 for(const x of rows){const k=nameKey(x.name),a=fiscalSum.get(k)||{name:x.name,cents:0,qty:0,known:true};a.cents+=x.cents;a.qty+=x.qty||0;a.known&&=x.qty!=null;fiscalSum.set(k,a)}
 const fingerprint=JSON.stringify(cart.map(x=>[x.id,x.name,x.qty,x.price]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));const cartTotal=[...sum.values()].reduce((a,x)=>a+x.cents,0);review.append(el("p","Carrinho "+brl(cartTotal)+" · Cupom "+brl(receipt.total)+" · Diferença "+brl(receipt.total-cartTotal)));
 for(const k of new Set([...sum.keys(),...fiscalSum.keys()])){const a=sum.get(k),b=fiscalSum.get(k),match=a&&b&&a.cents===b.cents&&(!b.known||Math.abs(a.qty-b.qty)<.0001);const line=el("p",(match?"✓ ":"⚠ ")+(a?.name||b.name)+" · "+(a?brl(a.cents):"não consta na lista")+" / "+(b?brl(b.cents):"não consta no cupom")+(a&&b&&b.known&&a.qty!==b.qty?" · quantidade diferente":""));review.append(line);
 if(select.value==="current"&&a?.items.length===1&&b&&a.cents!==b.cents&&b.known&&Math.abs(a.qty-b.qty)<.0001&&a.qty>0){const unit=Math.round(b.cents/a.qty);if(Math.round(unit*a.qty)===b.cents)review.append(btn("Corrigir preço de "+a.name,()=>{if(ctx.adjust(a.items[0].id,unit))render()}))}
 }
 if(!cart.length)review.append(el("p","Nenhum item comprado para comparar neste carrinho. Selecione uma compra do histórico."));
 review.append(el("p","Nomes abreviados no cupom podem aparecer como divergências: confira manualmente."));
 const decision=el("select");for(const d of ["A conferir","Conferido","Corrigido no carrinho","Resolvido no caixa"])decision.append(el("option",d));review.append(field("Resultado da conferência",decision),btn(checkout?"Confirmar e finalizar compra":"Guardar cupom",()=>{if(!active()||!ctx.edit())return;if(checkout&&JSON.stringify(ctx.items().filter(x=>x.done).map(x=>[x.id,x.name,x.qty,x.price]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))!==fingerprint){setNote("O carrinho mudou. Confira novamente.");render();return}const id="r:"+(receipt.key||crypto.randomUUID());const saved={...receipt,date:date.value||day(),merchant:merchant.value.trim().slice(0,120),photo:photo||data[id]?.photo||"",decision:decision.value,comparison:select.value,cartTotal,url:receipt.url||""};if(JSON.stringify(saved).length>440000){saved.photo="";}try{if(checkout&&working)return;put(id,saved);draw()}catch(e){setNote(e.message)}}));
 }
 const existing=(checkout?[]:Object.entries(data)).filter(([k,r])=>k.startsWith("r:")&&r).sort((a,b)=>String(b[1].date).localeCompare(String(a[1].date)));
 if(existing.length)body.append(el("h3","Cupons guardados"));for(const [k,r] of existing){const d=el("details");d.className="home-editor";d.append(el("summary",r.date+" · "+(r.merchant||"Cupom")+" · "+brl(r.total)),el("p",r.decision+" · "+r.rows.length+" itens"),el("p",r.rows.map(x=>x.name+" "+brl(x.cents)).join(" · ")));if(r.photo?.startsWith("data:image/jpeg;base64,")){const i=el("img");i.src=r.photo;i.alt="Cupom fiscal";i.style.maxWidth="100%";d.append(i)}if(r.url){try{const a=el("a","Abrir NFC-e");a.href=fiscalURL(r.url).url;a.target="_blank";a.rel="noopener noreferrer";d.append(a)}catch{}}body.append(d)}
}
