import test from 'node:test';
import assert from 'node:assert/strict';
import {World} from '../games/engine/ecs.js';
import {studyMovementSystem} from './study-systems.js';

test('study movement uses ECS position and respects pause',()=>{
    const world = new World();
    for (const id of ['player','camera','session']) world.create(id);
    world.set('player','position',{x:24,y:24});
    world.set('player','animation',{direction:'hero',moving:false,walkTime:0});
    world.set('camera','position',{x:0,y:0});
    world.set('session','controls',{paused:false});
    const context = {input:{isDown:key=>key==='right'},dt:0.05,map:{tiles:['....','....','....','....']},tileset:{tileSize:16},width:32,height:32,mode:'depth',actorVisible:true};
    studyMovementSystem(world,context);
    assert.equal(world.get('player','position').x,27.2);
    assert.equal(world.get('player','animation').direction,'right');
    world.get('session','controls').paused = true;
    studyMovementSystem(world,context);
    assert.equal(world.get('player','position').x,27.2);
    assert.equal(world.get('player','animation').moving,false);
    world.get('session','controls').paused = false;
    studyMovementSystem(world,{...context,mode:'scroll',actorVisible:false});
    assert.ok(Math.abs(world.get('camera','position').x-4.8)<1e-9);
});
