import test from 'node:test';
import assert from 'node:assert/strict';
import {World} from './ecs.js';
import {serializeWorld,deserializeWorld} from './ecs-serialization.js';
import {changeInventory,restoreHealth} from './inventory-systems.js';
test('queries match component intersection and destruction',()=>{
    const world=new World();
    world.create('a');world.create('b');
    world.set('a','position',{x:1}).set('a','sprite',{id:'hero'});
    world.set('b','position',{x:2});
    assert.deepEqual([...world.query('position','sprite')],['a']);
    world.remove('a','sprite');
    assert.deepEqual([...world.query('position','sprite')],[]);
    world.destroy('a');
    assert.deepEqual([...world.query()],['b']);
});
test('serialization preserves IDs and isolates data',()=>{
    const world=new World();
    world.create('hero');world.set('hero','position',{x:2});
    const restored=deserializeWorld(serializeWorld(world));
    restored.get('hero','position').x=3;
    assert.equal(world.get('hero','position').x,2);
    assert.equal(restored.get('hero','position').x,3);
});
test('inventory removes empty stacks and healing is capped',()=>{
    const world=new World();world.create('hero');
    world.set('hero','inventory',{bag:{tonic:1}});
    world.set('hero','health',{hp:8,maxHp:10});
    changeInventory(world,'hero','tonic',-1);
    assert.deepEqual(world.get('hero','inventory').bag,{});
    restoreHealth(world,'hero',5);
    assert.equal(world.get('hero','health').hp,10);
});
