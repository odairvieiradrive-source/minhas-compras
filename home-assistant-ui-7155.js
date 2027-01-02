import {parseAssistantIntent,planRestock,restockCandidates,spendAnswer,priceAnswer,activeOffers,brl} from "./home-assistant-7155.js";
import {essentialCategory} from "./pantry-model-7154.js";
import {searchKey,matchesSearch} from "./search-7152.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls)=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b};
const totalList=items=>items.reduce((n,x)=>n+Math.round(x.qty*x.price),0);
const targetKey=ctx=>JSON.stringify(ctx.target?.()||null);
export function makeRestock(ctx,intent){return planRestock({rows:ctx.stock(),intent,estimate:ctx.estimate,inList:ctx.inList,identity:ctx.identity,existing:totalList(ctx.items())})}
export function showListPreview(ctx,plan,intent={},onSuccess=()=>{}){
 const box=el("section",null,"assist-plan"),heading=el("b","Revisar produtos"),list=el("div",null,"assist-plan-list"),summary=el("strong"),note=el("small"),target=targetKey(ctx);
 box.append(heading,list,summary,note);const selected=[];
 for(const item of plan.items){const row=el("label",null,"assist-plan-row"),check=el("input"),info=el("div"),qty=el("input"),cost=el("strong");check.type="checkbox";check.checked=true;qty.type="number";qty.min="1";qty.max="100";qty.step="1";qty.value=String(item.qty);qty.setAttribute("aria-label","Quantidade de "+item.name);info.append(el("b",item.name),el("small",brl(item.price)+" / un. · "+item.source));row.append(check,info,qty,cost);list.append(row);selected.push({item,check,qty,cost})}
 const commit=button("Adicionar selecionados",()=>{
  if(target!==targetKey(ctx)||!ctx.edit()){note.textContent="A lista ou família mudou. Gere uma nova prévia.";return}
  const current=chosen();if(!current.valid||!current.rows.length||!current.within)return;
  if(current.rows.some(x=>ctx.inList(x.name))){note.textContent="Um produto já está na lista. Gere uma nova prévia.";return}
  if(intent.type==="restock"){const allowed=new Set(restockCandidates(ctx.stock(),intent).map(x=>searchKey(x.name)));if(current.rows.some(x=>!allowed.has(searchKey(x.name)))){note.textContent="O estoque mudou. Gere uma nova prévia.";return}}
  try{if(!ctx.add(current.rows)){note.textContent="Não foi possível adicionar à lista.";return}commit.disabled=true;selected.forEach(x=>{x.check.disabled=true;x.qty.disabled=true});note.textContent=current.rows.length+" produto(s) adicionado(s) à lista de compras.";commit.textContent="✓ Adicionados";onSuccess(current.rows)}catch(e){note.textContent=e.message||"Não foi possível adicionar."}
 },"primary assist-submit");
 function chosen(){const rows=[];let valid=true;for(const x of selected){const qty=Number(x.qty.value);if(x.check.checked){if(!Number.isInteger(qty)||qty<1||qty>100){valid=false;continue}rows.push({...x.item,qty})}}const total=rows.reduce((n,x)=>n+x.qty*x.price,0),within=intent.budget==null||total+totalList(ctx.items())<=intent.budget;return {rows,total,valid,within}}
 function recalc(){for(const x of selected)x.cost.textContent=brl(Math.max(0,Number(x.qty.value)||0)*x.item.price);const s=chosen();summary.textContent=s.rows.length+" produto(s) · "+brl(s.total);note.textContent=!s.within?"Total da lista excede o limite informado.":!s.valid?"Confira as quantidades.":(intent.budget!=null?"Total previsto da lista: "+brl(s.total+totalList(ctx.items()))+" de "+brl(intent.budget)+". ":"")+(plan.already?plan.already+" já na lista ou equivalente. ":"")+(plan.omitted?plan.omitted+" item(ns) não couberam no orçamento ou não têm preço. ":"")+(selected.some(x=>x.item.perishable)&&intent.days?"Planeje compras fracionadas de perecíveis; confira conservação. ":"")+"Preços estimados, confira no mercado.";commit.disabled=!ctx.edit()||!ctx.target?.()||!s.rows.length||!s.valid||!s.within}
 for(const x of selected){x.check.onchange=recalc;x.qty.oninput=recalc}
 if(!selected.length){heading.textContent="Nenhum produto para adicionar";note.textContent=plan.already?"Os itens encontrados já estão na lista.":plan.omitted?"Não encontrei produtos com preço dentro do limite.":"Não há itens que atendam aos critérios.";return box}
 box.append(commit);recalc();return box;
}
function explicitPlan(ctx,text){const clean=String(text).trim();if(!clean||/[?]/.test(clean))return null;const parts=clean.split(/\n|;|,\s+(?=[a-zA-ZÀ-ÿ])|\s+e\s+(?=(?:\d+\s+)?[a-zA-ZÀ-ÿ])/).map(s=>s.trim()).filter(Boolean);const items=[],seen=new Set();for(let p of parts){p=p.replace(/\b(?:na|a|à) lista(?: de compras)?$/i,"").trim();const m=p.match(/^(\d+)\s*(?:x\s*|un(?:idades?)?\s+(?:de\s+)?|\s+)(.+)$/i),qty=m?Number(m[1]):1,name=(m?m[2]:p).trim();if(!name||name.length>100||!Number.isInteger(qty)||qty<1||qty>100||/\b(todos|todas|itens|produtos|vermelh\w*|criticos|faltantes|essenciais)\b/.test(searchKey(name)))return null;const key=ctx.identity(name);if(seen.has(key)||ctx.inList(name))continue;seen.add(key);const quote=ctx.estimate(name);if(!Number.isSafeInteger(quote?.price)||quote.price<=0)continue;items.push({name,qty,price:quote.price,source:quote.source==="history"?"Último preço registrado":"Estimativa"})}return {items,total:items.reduce((a,x)=>a+x.qty*x.price,0),already:parts.length-items.length,omitted:0}}
const formattedStock=s=>s.name+" — "+s.qty.toLocaleString("pt-BR")+" un. "+(s.confirmed?"(conferido)":"(estimado)")+(s.daysLeft!=null?" · ~"+s.daysLeft+" dias":"");
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function createMenu(pool,days){
 const plan=[];const max=Math.min(14,days);const today=new Date();today.setHours(12,0,0,0);
 for(let i=0;i<max;i++){const date=new Date(today);date.setDate(today.getDate()+i);for(const [j,meal] of ["Café da manhã","Almoço","Jantar"].entries()){const choices=pool.filter(r=>r.cats?.includes(meal));if(choices.length){let choice=choices[(i+j)%choices.length];plan.push({date:dateKey(date),meal,id:choice.id,recipe:choice})}}}return plan;
}
export function createHomeAssistant(ctx){
 const sessions=new Map();let cleanup=()=>{};
 const examples=["Adicione os itens críticos","Repor somente essenciais","Quanto gastei este mês?","Quais ofertas estão vigentes?","O que posso jantar hoje?"];
 function session(){const k=ctx.scope();if(!sessions.has(k))sessions.set(k,{messages:[],previous:null,busy:false});return sessions.get(k)}
 const addMessage=(s,role,text,extra={})=>{s.messages.push({role,text,...extra});if(s.messages.length>40)s.messages.shift()};
 function render(root){
  cleanup();const s=session(),scope=ctx.scope(),header=el("div",null,"assist-head"),icon=el("span","✦","assist-avatar"),info=el("div"),newChat=button("Nova conversa",()=>{if(s.busy)return;s.messages=[];s.previous=null;drawMessages()});
  info.append(el("b","Assistente de mercado"),el("small","Despensa, compras e organização da casa"));header.append(icon,info,newChat);
  const chips=el("div",null,"assist-chips"),messages=el("div",null,"assist-messages"),composer=el("div",null,"assist-composer"),input=el("textarea"),send=button("Enviar",()=>void submit(input.value),"primary"),mic=button("🎙",()=>void dictation(),"assist-mic"),voiceStatus=el("small",null,"assist-voice-status");input.placeholder="Pergunte ou peça para adicionar produtos…";input.maxLength=600;input.rows=2;input.setAttribute("aria-label","Mensagem para o assistente");mic.setAttribute("aria-label","Gravar pergunta");composer.append(input,mic,send);
  for(const e of examples)chips.append(button(e,()=>void submit(e)));
  root.append(header,chips,messages,composer,voiceStatus);
  let alive=true,rec=null,stream=null,parts=[],timer=null;
  cleanup=()=>{alive=false;clearTimeout(timer);if(rec?.state==="recording"){rec.onstop=null;rec.stop()}stream?.getTracks().forEach(t=>t.stop())};
  function drawMessages(){
   if(!alive)return;messages.replaceChildren();
   if(!s.messages.length)messages.append(el("p","Como posso ajudar com suas compras hoje?","assist-welcome"));
   for(const m of s.messages){const b=el("section",null,"assist-bubble "+m.role);b.append(el("p",m.text));if(m.list){const ul=el("ul");for(const text of m.list)ul.append(el("li",text));b.append(ul)}
    if(m.plan&&!m.done){b.append(showListPreview(ctx,m.plan,m.intent,rows=>{m.done=true;m.text+="\n✓ "+rows.length+" produto(s) adicionados à lista.";drawMessages()}))}
    if(m.offers)for(const o of m.offers){const row=el("div",null,"assist-source");row.append(el("b",o.name+" · "+brl(o.price)+"/"+o.unit),el("small",o.store+" · "+o.city+" · até "+o.until.split("-").reverse().join("/")+(o.conditions?" · "+o.conditions:"")));const a=el("a","Ver oferta publicada");a.href=o.source;a.target="_blank";a.rel="noopener noreferrer";row.append(a);b.append(row)}
    if(m.recipes)for(const r of m.recipes){const item=button(r.title+(r.missing?.length?" · falta "+r.missing.join(", "):" · ingredientes estimados disponíveis"),()=>ctx.detail(r),"assist-recipe");b.append(item)}
    if(m.menu){for(const x of m.menu)b.append(button(x.date.split("-").reverse().join("/")+" · "+x.meal+" · "+x.recipe.title+(x.recipe.missing?.length?" · falta "+x.recipe.missing.join(", "):""),()=>ctx.detail(x.recipe),"assist-recipe"));if(!m.saved)b.append(button("Salvar cardápio",()=>{if(!ctx.edit())return;ctx.saveMenu(m.menu);m.saved=true;drawMessages()},"primary"));else b.append(el("small","✓ Cardápio salvo"))}
    if(m.nav)b.append(button(m.nav.label,()=>ctx.navigate(m.nav.type),"assist-nav"));messages.append(b)
   }
   if(s.busy)messages.append(el("p","Consultando…","assist-thinking"));send.disabled=s.busy;mic.disabled=s.busy;newChat.disabled=s.busy;messages.scrollTop=messages.scrollHeight;
  }
  async function dictation(){if(!alive)return;if(rec?.state==="recording"){rec.stop();return}if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){voiceStatus.textContent="Microfone indisponível. Digite sua pergunta.";return}try{stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true}});if(!alive){stream.getTracks().forEach(t=>t.stop());return}const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(m=>MediaRecorder.isTypeSupported(m));rec=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:64000}:{});parts=[];rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};rec.onstop=async()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());mic.textContent="🎙";mic.disabled=true;voiceStatus.textContent="Reconhecendo…";try{const blob=new Blob(parts,{type:rec.mimeType});if(!blob.size||blob.size>2200000)throw Error("Áudio muito longo.");const audio=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(",")[1]);fr.onerror=no;fr.readAsDataURL(blob)});const r=await ctx.api("voice",{audio});if(alive){input.value=r.text||"";voiceStatus.textContent="Confira a pergunta e toque em Enviar.";input.focus()}}catch(e){if(alive)voiceStatus.textContent=e.message||"Não consegui reconhecer. Digite sua pergunta."}finally{if(alive)mic.disabled=s.busy}};rec.start();mic.textContent="■";voiceStatus.textContent="Gravando… toque para parar.";timer=setTimeout(()=>{if(rec?.state==="recording")rec.stop()},20000)}catch(e){stream?.getTracks().forEach(t=>t.stop());if(alive)voiceStatus.textContent="Não foi possível gravar. Digite sua pergunta."}}
  async function submit(raw){
   const q=String(raw||"").trim().slice(0,600);if(!q||s.busy||scope!==ctx.scope())return;
   const intent=parseAssistantIntent(q,s.previous);addMessage(s,"user",q);input.value="";s.busy=true;drawMessages();
   try{
    if(intent.type==="help"){addMessage(s,"assistant","Abra Grupo, selecione o espaço da família e gere uma chave de convite. Sua esposa deve entrar na conta dela e usar a chave em Entrar com convite.",{nav:{label:"Abrir Grupo",type:"family"}})}
    else{
     await ctx.refresh?.();if(scope!==ctx.scope()||!alive)return;
     const rows=ctx.stock(),history=ctx.history(),data=ctx.data();
     if(intent.type==="restock"){const p=makeRestock(ctx,intent);addMessage(s,"assistant",p.items.length?"Separei os produtos conforme seu pedido, sem incluir itens ignorados. Confira as quantidades antes de confirmar.":"Não encontrei novos produtos para essa reposição.",{plan:p,intent})}
     else if(intent.type==="add"){const p=explicitPlan(ctx,intent.text);addMessage(s,"assistant",p?"Confira os produtos que você pediu antes de adicionar.":"Não consegui identificar os produtos com segurança. Informe os nomes e quantidades, por exemplo: 2 leites, 1 arroz.",p?{plan:p,intent}:{})}
     else if(intent.type==="stock"){let found=rows.filter(x=>!x.ignored&&(!intent.essential||essentialCategory(x.name)));if(intent.category){found=found.filter(x=>intent.category==="Proteínas"?/proteina|carne/.test(searchKey(x.rule.kind)):x.rule.kind===intent.category)}if(intent.low)found=found.filter(x=>intent.empty?x.qty<=.01:x.low);addMessage(s,"assistant",found.length?found.length+" produto(s) encontrados. Quantidades são estimativas, salvo conferência manual.":"Não encontrei produtos com esses critérios.",{list:found.slice(0,35).map(formattedStock)})}
     else if(intent.type==="expiry"){const found=rows.filter(x=>!x.ignored&&x.qty>0&&(x.needsExpiry||x.needsReview));addMessage(s,"assistant",found.length?"Confira estes produtos. Uma revisão sugerida não equivale à validade do fabricante.":"Não há alertas ativos de validade ou revisão.",{list:found.slice(0,35).map(x=>x.name+" — "+(x.expiry?"rótulo: "+x.expiry.split("-").reverse().join("/"):"conferir rótulo e conservação"))})}
     else if(intent.type==="spending"){const a=spendAnswer(history,data,intent,new Date(),ctx.ledger?.()||[]);addMessage(s,"assistant",a.answer)}
     else if(intent.type==="prices"){const values=priceAnswer(history,data,q);addMessage(s,"assistant",values.length?"Menores preços unitários registrados, separados por descrição do produto. O estabelecimento é identificado pela seleção na compra ou pelo cupom vinculado.":"Não encontrei preço correspondente no histórico.",{list:values.map(x=>x.name+" · "+brl(x.price)+" · "+x.date+(x.where?" · "+x.where+(x.city?" – "+x.city:""):x.list?" · lista "+x.list:""))})}
     else if(intent.type==="offers"){const offers=activeOffers(await ctx.offers(),q);if(scope!==ctx.scope()||!alive)return;addMessage(s,"assistant",offers.length?"Estas são ofertas registradas ainda vigentes, não uma busca de todos os mercados em tempo real. Confira a publicação e condições.":"Não encontrei ofertas registradas e vigentes para esse pedido. Abra Ofertas para pesquisar os mercados.",{offers,nav:{label:"Pesquisar ofertas",type:"offers"}})}
     else if(intent.type==="recipes"){const found=ctx.recipes().filter(r=>!intent.meal||r.cats?.includes(intent.meal)).slice(0,8);addMessage(s,"assistant",found.length?"Encontrei receitas publicadas compatíveis com o estoque estimado. Confira ingredientes e conservação antes de preparar.":"Não encontrei receitas publicadas compatíveis agora. Você pode pesquisar outras receitas na internet.",{recipes:found,nav:{label:"Abrir receitas",type:"recipes"}})}
     else if(intent.type==="mealplan"){const plan=createMenu(ctx.recipes(),intent.days);addMessage(s,"assistant",plan.length?"Montei um cardápio de até "+Math.min(14,intent.days)+" dias com receitas publicadas compatíveis. As opções podem se repetir; confira ingredientes, quantidades e perecíveis.":"Não há receitas publicadas compatíveis para montar o cardápio.",plan.length?{menu:plan}:{nav:{label:"Abrir receitas",type:"recipes"}})}
     else{
      const matches=rows.filter(x=>q.split(/\s+/).some(t=>t.length>=4&&matchesSearch(x.name,t))),ordered=[...new Set([...matches,...rows.filter(x=>x.low&&!x.ignored),...rows])].slice(0,90);
      const context={pessoas:ctx.people(),estoque:ordered.map(x=>({nome:x.name,qtd:x.qty,estimado:!x.confirmed,ignorado:x.ignored,dias:x.daysLeft,validade:x.expiry||null})),lista:ctx.items().slice(0,100).map(x=>({nome:x.name,qtd:x.qty,precoCentavos:x.price,comprado:x.done})),totalListaCentavos:totalList(ctx.items()),historicoRecente:history.slice(0,50).map(x=>({nome:x.name,qtd:x.qty,precoCentavos:x.price,mercado:x.store||null,cidade:x.store_city||null,data:dateKey(new Date(x.archived))})),receitasPublicadas:ctx.recipes().slice(0,12).map(r=>({titulo:r.title,faltam:r.missing,fonte:r.url})),gastosMes:spendAnswer(history,data,{query:"gastos este mes"},new Date(),ctx.ledger?.()||[]).total};
      let serialized=JSON.stringify(context);while(serialized.length>22000&&context.estoque.length){context.estoque.pop();serialized=JSON.stringify(context)}
      const turns=s.messages.slice(0,-1).slice(-8).map(x=>({role:x.role,text:x.text.slice(0,750)}));
      const r=await ctx.api("homeAsk",{group:ctx.group(),question:q,context:serialized,turns});if(scope!==ctx.scope()||!alive)return;addMessage(s,"assistant",String(r.answer||"Não encontrei informação suficiente.").slice(0,5000))
     }
     if(intent.type!=="ask")s.previous=intent;
    }
   }catch(e){if(scope===ctx.scope()&&alive)addMessage(s,"assistant","Não consegui concluir a consulta agora. "+(e.message||"Tente novamente.")+" Os atalhos de reposição e as consultas locais continuam disponíveis.")}
   finally{s.busy=false;if(alive&&scope===ctx.scope())drawMessages()}
  }
  input.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void submit(input.value)}};drawMessages();
 }
 return {render,close:()=>cleanup()};
}
