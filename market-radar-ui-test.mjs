import assert from 'node:assert/strict';import {setupRadar} from './market-radar-ui-7110.js';
class E{constructor(t){this.t=t;this.children=[];this._text='';this.open=false;this.value='';this.events={};this.disabled=false}get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}set textContent(v){this._text=String(v);this.children=[]}append(...a){this.children.push(...a)}replaceChildren(...a){this._text='';this.children=a}showModal(){this.open=true}close(){this.open=false;this.events.close?.()}addEventListener(k,f){this.events[k]=f}}
const ids={},storage=new Map();globalThis.document={getElementById:i=>ids[i]??=new E(i),createElement:t=>new E(t)};globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
const data={elements:[{type:'node',id:987,tags:{name:'Mercado da Vila',shop:'convenience'}},{type:'node',id:986,tags:{name:'Açougue da Vila',shop:'butcher'}}]};
globalThis.fetch=async (url)=>{if(String(url).includes('overpass'))return new Response(JSON.stringify(data));if(String(url).includes('ibge'))return new Response(JSON.stringify([{nome:'Alta Floresta',id:5100250},{nome:'Sinop',id:5107909}]));throw Error("CORS blocked")};
setupRadar({getItems:()=>[{name:'Fraldinha',qty:1,price:3000,done:false}]});
ids.radarOpen.onclick();assert(ids.radarDialog.open);ids.radarUF.value='MT';ids.radarUF.onchange();ids.radarCity.value='Alta Floresta';ids.radarRefresh.onclick();await new Promise(r=>setTimeout(r,100));assert.match(ids.radarCount.textContent,/12 estabelecimentos/);
assert.match(ids.radarStores.textContent,/Mercado da Vila/);assert.match(ids.radarComparison.textContent,/0 de 1/);assert.match(ids.radarStores.textContent,/Leitura automática indisponível/);
ids.radarFilter.value='açougue';ids.radarFilter.oninput();assert.match(ids.radarStores.textContent,/Açougue da Vila/);assert(!ids.radarStores.textContent.includes('Mercado da Vila'));
ids.radarFilter.value='';ids.radarFilter.oninput();ids.radarProduct.value='fraldinha';ids.radarProduct.oninput();assert.match(ids.radarStores.textContent,/Buscar fraldinha/);
ids.radarClose.onclick();assert.equal(ids.radarDialog.open,false);assert.equal(ids.radarStores.textContent,'');
console.log('PASS: opening, selection, dynamic results, scan failure, store filter, item search, close cancellation');
