/* Run: node games/engine/save.test.cjs */
const assert=require('node:assert/strict');
require('./rpg.js');require('./save.js');require('../willowbrook/data.js');
const mem=new Map(),backend={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
const store=new RPGSaveStore('willowbrook',()=>backend),other=new RPGSaveStore('other',()=>backend);
const g=new TileRPG(Willowbrook);assert.equal(store.read(g).status,'empty');
g.state.x=7.125;g.state.y=5.375;g.state.hp=17;g.facing=[1,0];g.gateLock=true;
g.effects([{item:'ledger'},{flag:'ledgerFound'},{flag:'cult65'},{quest:'missing',status:'active'}]);
const expected=g.snapshot();const detached=g.snapshot();detached.state.bag.ledger=99;assert.equal(g.count('ledger'),1);
assert.equal(store.save(g).status,'ready');assert.equal(other.read(g).status,'empty');
const previous=mem.get(store.key);g.say(['test']);assert.equal(store.save(g).status,'error');assert.equal(mem.get(store.key),previous);
const fresh=new TileRPG(Willowbrook);let loaded=0;fresh.bus.subscribe(e=>{if(e.type==='load')loaded++;});
assert.equal(store.load(fresh).status,'ready');assert.deepEqual(fresh.snapshot(),expected);assert.equal(loaded,1);
fresh.state.hp=5;assert.equal(store.load(fresh).status,'ready');assert.equal(fresh.state.hp,17);
fresh.fight('cult',[]);assert.equal(store.save(fresh).status,'error');assert.equal(store.load(fresh).status,'ready');assert.equal(fresh.mode,'world');assert.equal(fresh.enemy,null);
const broken=JSON.parse(previous);broken.snapshot.state.map='unknown';mem.set(store.key,JSON.stringify(broken));assert.equal(store.load(fresh).status,'error');assert.deepEqual(fresh.snapshot(),expected);
for(const mutate of [s=>s.version=99,s=>s.state.x=0,s=>s.state.hp=0,s=>s.state.bag.ledger=-1,s=>s.state.flags.ledgerFound='yes',s=>s.facing=[9,9]]){const bad=JSON.parse(previous);mutate(bad.snapshot);mem.set(store.key,JSON.stringify(bad));assert.equal(store.load(fresh).status,'error');assert.deepEqual(fresh.snapshot(),expected);}
mem.set(store.key,'{');assert.equal(store.read(fresh).status,'error');
mem.set(store.key,previous);const quota=new RPGSaveStore('willowbrook',()=>({...backend,setItem(){throw Error('quota');}}));assert.equal(quota.save(fresh).status,'error');assert.equal(mem.get(store.key),previous);
const blocked=new RPGSaveStore('willowbrook',()=>{throw Error('blocked');});assert.equal(blocked.read(fresh).status,'error');assert.equal(blocked.save(fresh).status,'error');
assert.equal(store.save(fresh).status,'ready');fresh.reset();assert.equal(store.load(fresh).status,'ready');assert.deepEqual(fresh.snapshot(),expected);
console.log('Save/load, snapshot isolation, validation, storage errors and game isolation passed.');
