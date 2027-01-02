import {mountStorePicker} from "./store-directory-7155.js";
import {openReceipts} from "./receipt-7141.js";
const el=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
const money=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const button=(label,fn,cls="")=>Object.assign(el("button",label),{type:"button",onclick:fn,className:cls});
export const totalCart=items=>items.reduce((a,x)=>a+Math.round(x.qty*x.price),0);
export const parseTotal=s=>{const raw=String(s).trim().replace(/^R\$\s*/i,"");if(!/^(?:\d+(?:,\d{1,2}|\.\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/.test(raw))return null;const n=raw.includes(",")?Number(raw.replaceAll(".","").replace(",",".")): /^\d{1,3}(?:\.\d{3})+$/.test(raw)?Number(raw.replaceAll(".","")):Number(raw);const v=Math.round(n*100);return Number.isSafeInteger(v)&&v>=0&&v<=1000000000?v:null};
const date=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
export function setupCheckout(ctx){
 const dlg=document.getElementById("checkoutDialog"),body=document.getElementById("checkoutBody");
 let session=0;
 document.getElementById("checkoutClose").onclick=()=>dlg.close();
 function open(){
 const c=ctx.context();if(!c?.items.length)return;
 const stamp=++session,active=()=>stamp===session&&dlg.open&&ctx.context()?.scope===c.scope&&ctx.context()?.lid===c.lid;
 const items=()=>active()?ctx.context().items:[];
 let picker;const finish=record=>{if(!active())throw Error("O carrinho foi alterado. Volte e confira novamente.");if(!items().length)throw Error("O carrinho está vazio.");if(record&&record.cartTotal!==totalCart(items()))throw Error("O total do carrinho mudou. Confira novamente antes de finalizar.");const store=picker?.get()||null;if(ctx.finish(c,record,store)){session++;dlg.close();ctx.after()}else throw Error("Não foi possível finalizar. Os produtos foram mantidos.")};
 body.replaceChildren();const summary=el("section");summary.className="checkout-total";summary.append(el("small",c.items.length+" produtos no carrinho"),el("strong",money(totalCart(c.items))));body.append(summary);picker=mountStorePicker({root:body,active,onSelect:()=>{},enabled:ctx.marketEnabled?.()!==false});
 const mode=el("div");mode.className="checkout-options";const content=el("div");const note=el("p");note.setAttribute("role","status");let generation=0;
 function use(name){const t=++generation;content.replaceChildren();note.textContent="";
 for(const b of mode.children)b.setAttribute("aria-pressed",String(b.dataset.mode===name));
 if(name==="qr"){
  openReceipts({body:content,ctx:{api:ctx.api,items,edit:()=>active(),adjust:(iid,price)=>{const ok=active()&&ctx.adjust(iid,price);if(ok){summary.children[0].textContent=items().length+" produtos no carrinho";summary.children[1].textContent=money(totalCart(items()))}return ok}},data:{},history:[],put:(id,r)=>finish({...r,checkout:true,receiptId:id,cartTotal:r.cartTotal}),draw:()=>{},active:()=>active()&&generation===t,receiptLines:ctx.receiptLines,checkout:true});
 }else if(name==="total"){
  const label=el("label","Total pago no caixa (R$)"),amount=el("input");amount.type="text";amount.inputMode="decimal";amount.placeholder="0,00";label.append(amount);const diff=el("p");diff.className="checkout-diff";const submit=button("Confirmar e finalizar",()=>{const val=parseTotal(amount.value);if(val===null){note.textContent="Informe um valor válido, por exemplo 123,45.";return}try{const cartTotal=totalCart(items());finish({checkout:true,source:"total",rows:[],total:val,cartTotal,date:date(),merchant:picker?.get()?.name||"",decision:val===cartTotal?"Total conferido":"Diferença registrada",complete:false})}catch(e){note.textContent=e.message}},"primary");
  function compare(){const v=parseTotal(amount.value);if(v===null){diff.textContent="";submit.disabled=true;return}submit.disabled=false;const d=v-totalCart(items());diff.textContent=d===0?"✓ Total confere com o carrinho":(d>0?"⚠ Caixa cobrou ":"⚠ Caixa cobrou ")+money(Math.abs(d))+(d>0?" a mais":" a menos");diff.className="checkout-diff "+(d?"checkout-warning":"checkout-ok")}
  amount.oninput=compare;content.append(label,diff,el("p","O valor pago ficará salvo; os preços individuais não serão alterados automaticamente."),submit);compare();amount.focus();
 }else if(name==="skip"){content.append(el("p","Os produtos comprados serão arquivados com os valores registrados. Os pendentes continuam na lista."),button("Finalizar sem conferir",()=>{try{finish(null)}catch(e){note.textContent=e.message}},"primary"))}
 }
 for(const [name,label] of [["qr","📷 Escanear QR Code"],["total","R$ Informar total do caixa"],["skip","Finalizar sem conferência"]]){const b=button(label,()=>use(name));b.dataset.mode=name;b.setAttribute("aria-pressed","false");mode.append(b)}
 body.append(mode,content,note);dlg.showModal();
 }
 return {open};
}
