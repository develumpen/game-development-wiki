/* Run: node games/engine/rpg.test.cjs */
const assert=require('node:assert/strict');
require('./rpg.js');require('../willowbrook/data.js');
const g=new TileRPG(Willowbrook);
function drain(){while(g.mode==='dialog')g.button('a');}
function event(sprite,x,y){const e=g.events().find(e=>e.sprite===sprite&&e.x===x&&e.y===y);assert.ok(e,sprite+' '+x+','+y);g.interact(e);drain();}
function battle(id,x,y){event(id,x,y);assert.equal(g.mode,'combat');while(g.mode==='combat'){if(g.state.hp<12&&g.count('tonic'))g.combat('Medicine');else g.combat('Attack');}drain();assert.equal(g.mode,'world');}
function gate(x,y){const e=g.events().find(e=>e.pass&&e.x===x&&e.y===y);assert.ok(e);g.interact(e);}
assert.equal(g.nearbyEvent().sprite,'ward');g.button('a');drain();assert.equal(g.state.quests.missing,'active');
gate(14,5);assert.equal(g.state.map,'docks');battle('cult',6,5);battle('fish',11,8);gate(14,8);
event('crate',13,1);assert.equal(g.count('ledger'),0);battle('cult',5,8);battle('fish',12,3);gate(14,9);event('crate',10,13);battle('cult',6,8);battle('fish',15,5);event('crate',21,2);assert.equal(g.mode,'choice');g.button('a');drain();assert.equal(g.count('manifest'),1);gate(1,13);event('crate',13,1);assert.equal(g.count('ledger'),1);
gate(1,8);gate(1,5);event('ward',2,8);assert.equal(g.state.flags.chapel,true);gate(14,5);gate(14,2);
event('ellis',3,1);assert.equal(g.state.quests.missing,'complete');event('crate',2,5);battle('cult',5,7);battle('fish',9,4);battle('keeper',12,2);gate(14,8);event('crate',10,13);battle('fish',6,7);battle('cult',11,11);battle('keeper',21,5);event('bell',21,2);assert.equal(g.count('clapper'),1);gate(1,13);event('bell',13,1);assert.equal(g.mode,'end');assert.equal(g.state.quests.bells,'complete');
g.button('start');assert.equal(g.mode,'world');assert.equal(g.state.map,'town');
const move=new TileRPG(Willowbrook);move.state.x=7;move.state.y=5;move.updateMovement(1,1,.05);assert.ok(Math.abs(Math.hypot(move.state.x-7,move.state.y-5)-.15)<1e-8);assert.ok(!Number.isInteger(move.state.x));move.state.x=1;move.state.y=5;for(let i=0;i<20;i++)move.updateMovement(-1,0,.05);assert.ok(move.state.x>=.78-1e-9);
console.log('Quest, combat, inventory, restart, movement and collision tests passed.');
