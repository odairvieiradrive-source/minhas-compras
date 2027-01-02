import assert from 'node:assert/strict';import {setupFamily} from './family-7152.js';
class E{constructor(t){this.t=t;this.children=[];this._text='';this.dataset={};this.value='';this.style={};this.open=false;this.events={};this.classList={add(){}};}get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}set textContent(v){this._text=String(v);this.children=[]}append(...a){this.children.push(...a);if(this.t==='select'&&!this.value)this.value=a[0].value||a[0].textContent}replaceChildren(...a){this._text='';this.children=a}setAttribute(k,v){this[k]=v}showModal(){this.open=true}close(){this.open=false;this.onclose?.()}scrollIntoView(){}get valueAsNumber(){return Number(this.value)}}
const ids={},storage=new Map();globalThis.document={getElementById:i=>ids[i]??=new E(i),createElement:t=>new E(t)};globalThis.window={addEventListener(){}};globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
let data={}, added=[];const now=Date.now();
const family=setupFamily({scope:()=>"user:family",group:()=>"family",api:async(a,b)=>{data={...data,...b.changes};return {values:data}},edit:()=>true,history:async()=>({rows:[{name:"Milho verde em lata 170g",qty:2,archived:now-7*86400000},{name:"Costela de porco",qty:1,archived:now-86400000},{name:"Arroz 5 kg",qty:1,archived:now-40*86400000}]}),add:items=>{added.push(...items);return true},inList:name=>added.some(x=>x.name===name),items:()=>added,detail:()=>{}});
await ids.familyOpen.onclick();const b=ids.familyBody;assert.match(b.textContent,/2 pessoas na casa/);assert.match(b.textContent,/Milho verde/);assert.match(b.textContent,/Revisar rótulo até/);assert.match(b.textContent,/Confira a validade/);assert.match(b.textContent,/Costela de porco/);const find=(e,p)=>p(e)?e:e.children.map(x=>find(x,p)).find(Boolean);
assert.match(b.textContent,/Despensa crítica/);assert.match(ids.familyPreviewTitle.textContent,/Despensa crítica/);assert(find(b,e=>e.dataset.kind==="corn"));assert(find(b,e=>e.dataset.kind==="rice"));const empty=find(b,e=>e.className==="pantry-meter empty");assert.equal(empty.children[0].style.width,"100%");assert.equal(empty['aria-valuenow'],"0");const confirm=find(b,e=>e['aria-label']==="Confirmar quantidade de Milho verde em lata 170g");confirm.onclick();assert(data['p:milho verde em lata 170g']);assert.match(b.textContent,/Quantidade confirmada/);const correct=find(b,e=>e['aria-label']==="Corrigir estoque de Milho verde em lata 170g");correct.onclick();let actual=find(b,e=>e['aria-label']==="Quantidade real de Milho verde em lata 170g");assert(actual);actual.value="3";let form=find(b,e=>e.className==="pantry-inline-edit"&&!e.hidden);assert(form);find(form,e=>e._text==="Salvar correção").onclick();assert.match(b.textContent,/Estoque conferido: 3 unidades/);
const count=find(b,e=>e['aria-label']==='Pessoas na casa');count.value='4';find(b,e=>e._text==='Salvar e recalcular').onclick();assert.match(b.textContent,/4 pessoas na casa/);assert.match(b.textContent,/4 pessoas na casa/);
console.log('Despensa UI: estimativa inicial, avisos de validade, ajuste de família sincronizado');

const riceCard=()=>find(b,e=>e.className==="pantry-product"&&e.textContent.includes('Arroz 5 kg'));
find(riceCard(),e=>e._text.includes('Ignorar alertas')).onclick();
assert(riceCard());assert.match(riceCard().textContent,/Alertas ignorados/);
assert.doesNotMatch(ids.familyPreviewText.textContent,/Arroz/);
assert.equal(JSON.parse(storage.get('mc-home-v1:user:family'))['p:arroz 5 kg'].ignored,true);
find(b,e=>e._text==='Ignorados (1)').onclick();
assert(riceCard());assert(!find(b,e=>e.className==="pantry-product"&&e.textContent.includes('Costela')));
const add=find(riceCard(),e=>e.className==='pantry-add');assert(!add.disabled);add.onclick();assert.equal(add.className,'pantry-add pantry-added');assert(add.disabled);assert.equal(added.length,1);assert.match(b.textContent,/Arroz 5 kg adicionado à lista de compras/);add.onclick();assert.equal(added.length,1);
find(riceCard(),e=>e._text.includes('Reativar alertas')).onclick();
assert.doesNotMatch(b.textContent,/Alertas ignorados/);
assert.match(ids.familyPreviewTitle.textContent,/Despensa crítica/);
console.log('Ignored pantry UI, preview, shopping list button, and reactivation OK');
