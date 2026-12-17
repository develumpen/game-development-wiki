/* Run: node games/engine/journal.test.cjs */
const assert=require('node:assert/strict');
require('./rpg.js');require('./save.js');require('../willowbrook/data.js');
const g=new TileRPG(Willowbrook);
const drain=()=>{while(g.mode==='dialog')g.button('a');};
assert.equal(g.questDetails('missing').status,'Not started');
g.button('a');drain();
const first=g.questDetails('missing');assert.equal(first.conversations.length,1);assert.equal(first.conversations[0].title,'Mrs. Ward - missing researcher');assert.ok(first.conversations[0].lines.some(l=>l.includes('ledger')));assert.ok(first.hint.includes('fishery'));
g.interact(g.events().find(e=>e.sprite==='npc'));drain();assert.equal(g.questDetails('missing').conversations.length,2);
g.interact(g.events().find(e=>e.sprite==='npc'));drain();assert.equal(g.questDetails('missing').conversations.length,2);
g.fight('cult',[]);while(g.mode==='combat')g.combat('Attack');drain();assert.equal(g.enemyRecords()[0].count,1);assert.equal(g.enemyRecords()[0].hp,18);
g.fight('cult',[]);while(g.mode==='combat')g.combat('Attack');drain();assert.equal(g.enemyRecords()[0].count,2);
g.effects([{flag:'manifestFound'}]);assert.ok(g.questDetails('missing').hint.includes('chest'));
const mem=new Map(),store=new RPGSaveStore('journal-test',()=>({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}));
assert.equal(store.save(g).status,'ready');const fresh=new TileRPG(Willowbrook);assert.equal(store.load(fresh).status,'ready');assert.deepEqual(fresh.snapshot(),g.snapshot());
const legacy=g.snapshot();legacy.version=1;delete legacy.state.questLog;delete legacy.state.defeated;legacy.state.flags.cult65=true;fresh.restore(legacy);assert.equal(fresh.enemyRecords()[0].count,1);assert.equal(fresh.questDetails('missing').conversations[0].title,'Mrs. Ward - missing researcher');
const bad=fresh.snapshot();bad.state.defeated.cult=-1;assert.throws(()=>fresh.restore(bad));assert.equal(fresh.enemyRecords()[0].count,1);
console.log('Journal hints, history, deduplication, enemy statistics, persistence and legacy migration passed.');
