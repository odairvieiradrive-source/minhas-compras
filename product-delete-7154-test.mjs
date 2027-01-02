import assert from 'node:assert/strict';
import {productIdentity,removeProductRows,showProductDelete} from './product-delete-7153.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
// Load the actual Durable Object with unused external modules omitted in this isolated test.
const source=readFileSync(new URL('./server/collab.js',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
const {FamilyStore}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const db=new DatabaseSync(':memory:');const sql={exec(q,...args){if(!args.length&&q.includes(';')){db.exec(q);return []}return db.prepare(q).all(...args)}};
const store=new FamilyStore({storage:{sql,transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}},waitUntil(){}},{});
const call=async(action,body,uid='u1')=>{const res=await store.fetch(new Request('https://internal/action',{method:'POST',body:JSON.stringify({user:{uid,label:uid,verified:true},action,body})}));return {status:res.status,...await res.json()}};
const g='p_u1';await call('groups',{});
sql.exec('INSERT INTO groups_v6 VALUES(?,?,?)','other','Other','u2');sql.exec('INSERT INTO members VALUES(?,?,?)','other','u2','owner');sql.exec('INSERT INTO members VALUES(?,?,?)',g,'u2','viewer');
sql.exec('INSERT INTO lists(gid,id,name) VALUES(?,?,?)',g,'l1','Lista');sql.exec('INSERT INTO lists(gid,id,name) VALUES(?,?,?)',g,'l2','Outra');sql.exec('INSERT INTO lists(gid,id,name) VALUES(?,?,?)','other','l3','Other');
for(const [group,lid,id,name] of [[g,'l1','a','Pêssego em calda'],[g,'l2','b','PESSEGO EM CALDA'],[g,'l1','c','Pêssego fresco'],['other','l3','d','Pêssego em calda']]){
 sql.exec('INSERT INTO items(gid,lid,id,name,qty,price,done) VALUES(?,?,?,?,?,?,?)',group,lid,id,name,1,100,0);
 sql.exec('INSERT INTO purchase_history VALUES(?,?,?,?,?,?,?,?,?)',group,lid,id,'Lista',name,1,100,1,'u1');
}
await call('homeData',{group:g,changes:{'p:pessego em calda':{name:'Pêssego em calda',qty:1},'p:pessego fresco':{name:'Pêssego fresco',qty:1},'r:receipt':{total:100},house:2}});
const only=await call('sync',{group:g,ops:[{type:'deleteItem',lid:'l1',iid:'a',id:'op1'}]});
assert.equal(only.lists[0].items.some(x=>x.id==='a'),false);assert.equal((await call('history',{group:g})).items.length,3);
assert.equal((await call('purgeProduct',{group:g,name:'pessego em calda'},'u2')).status,403);
const purged=await call('purgeProduct',{group:g,name:'pessego em calda'});assert.equal(purged.status,200);assert.equal(purged.purgeRevision,1);
assert.deepEqual((await call('history',{group:g})).items.map(x=>x.name),['Pêssego fresco']);
assert.deepEqual(sql.exec('SELECT name FROM items WHERE gid=?',g).map(x=>x.name),['Pêssego fresco']);
assert.equal(sql.exec('SELECT name FROM items WHERE gid=?','other').length,1);
const ledger=await call('financeLedger',{group:g});assert.equal(ledger.items.length,2);assert.equal(ledger.items.reduce((n,x)=>n+x.amount,0),200);assert(ledger.items.every(x=>!('name' in x)&&!('qty' in x)&&!('price' in x)));assert.equal((await call('financeLedger',{group:'other'},'u1')).status,403);
let home=await call('homeData',{group:g,changes:{'p:pessego em calda':{name:'Pêssego em calda',qty:1}},purgeRevision:0});assert(!home.values['p:pessego em calda']);assert(home.values['r:receipt']);assert(home.values['p:pessego fresco']);
home=await call('homeData',{group:g,changes:{'p:pessego em calda':{name:'Pêssego em calda',qty:1}},purgeRevision:1});assert(home.values['p:pessego em calda']);
assert.equal(productIdentity('PÊSSEGO em calda'),'pessego em calda');assert.equal(removeProductRows([{name:'Pêssego fresco'},{name:'Pessego em calda'}],'pêssego em calda').length,1);
const ids={};const doc={getElementById:id=>ids[id]??={showModal(){this.open=true},close(){this.open=false}}};
let listRemoves=0,permanent=0;const open=()=>showProductDelete({name:'Pêssego',fromList:true,canPurge:true,doc,remove:()=>{listRemoves++;return true},purge:async()=>{permanent++}});
open();ids.productDeleteOnly.onclick();assert.equal(listRemoves,1);assert.equal(permanent,0);
open();ids.productDeleteAll.onclick();assert.equal(permanent,0);assert.equal(ids.productDeleteConfirm.hidden,false);ids.productDeleteCancel.onclick();assert.equal(permanent,0);
open();ids.productDeleteAll.onclick();await ids.productDeleteConfirm.onclick();assert.equal(permanent,1);
console.log('OK: list-only, physical purge, group permissions, other product/group preserved, receipts preserved, stale pantry prevention, re-add enabled, UI confirmation.');
