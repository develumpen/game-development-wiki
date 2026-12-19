import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuthoringWorld} from './authoring-world.js';
import {componentCommands} from './component-commands.js';
import {playerCommands} from './player-commands.js';
import {mapEntityCommands} from './map-entity-commands.js';
import {History} from './history.js';
import {protectedPositions} from './collision-model.js';
import {references} from './resource-commands.js';

function fixture() {
    const authoring = createAuthoringWorld();
    const project = authoring.restore({
        version:2,id:'test',scenario:{items:{tonic:{}}},
        world:{maps:{town:{},farm:{}}},
        entities:[
            {id:'player',components:{player:{},position:{map:'town',x:0,y:0},health:{maxHp:10},attack:{power:2},locomotion:{speed:4},inventory:{bag:{}}}},
            {id:'npc',components:{position:{mapId:'town',x:1,y:1},sprite:{id:'npc'},metadata:{},interaction:{}}}
        ]
    });
    return {authoring,project,world:authoring.world};
}

test('native editor rejects old project formats',()=>{
    assert.throws(()=>createAuthoringWorld().restore({version:1}),/Native ECS/);
});

test('native property commands preserve extended components',()=>{
    const {authoring,project,world} = fixture();
    world.set('player','attack',{power:2,critical:0.1});
    const player = playerCommands(world,project.scenario,{projectLegacy:false});
    const npc = componentCommands(world,'npc',{projectLegacy:false});
    player.setAttack(5);
    player.setHealth(20);
    player.setItem('tonic',2);
    npc.move(3,4);
    npc.set('wander',{radius:2,speed:1});
    npc.remove('sprite');
    const snapshot = authoring.snapshot(project);
    authoring.restore(snapshot);
    assert.deepEqual(world.get('player','attack'),{power:5,critical:0.1});
    assert.equal(world.get('player','health').hp,20);
    assert.equal(world.get('player','inventory').bag.tonic,2);
    assert.equal(world.get('npc','position').x,3);
    assert.equal(world.has('npc','sprite'),false);
    assert.equal(world.has('npc','event'),false);
});

test('native entity lifecycle and history preserve custom components',()=>{
    const {authoring,project,world} = fixture();
    const commands = mapEntityCommands(project,project.world.maps.town,world,{projectLegacy:false});
    world.set('npc','custom',{nested:{value:42}});
    const history = new History();
    history.checkpoint(authoring.snapshot(project));
    const copy = commands.duplicate('npc',{x:2,y:2});
    assert.deepEqual(world.get(copy.entityId,'custom'),{nested:{value:42}});
    commands.remove('npc');
    assert.equal(world.has('npc','position'),false);
    authoring.restore(history.undo(authoring.snapshot(project)));
    assert.equal(world.has('npc','position'),true);
    assert.equal(world.has(copy.entityId,'position'),false);
});

test('native collision and reference queries use live components',()=>{
    const {project,world} = fixture();
    world.set('player','position',{map:'town',x:2,y:2});
    world.set('player','inventory',{bag:{tonic:1}});
    world.set('npc','interaction',{pass:true,to:{map:'town',x:4,y:4}});
    world.set('npc','dialogue',[{enemy:'slime',effects:[{quest:'rescue'}]}]);
    assert.deepEqual(protectedPositions(project,'town',world),new Set(['2,2','1,1','4,4']));
    assert.ok(references(project,'Items','tonic',world).length);
    assert.ok(references(project,'Enemies','slime',world).length);
    assert.ok(references(project,'Quests','rescue',world).length);
});
