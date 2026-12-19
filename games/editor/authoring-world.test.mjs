import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuthoringWorld} from './authoring-world.js';

test('authoring world preserves identity and reconciles edited projects', () => {
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc',nodes:[]}]}}},
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    assert.equal(world.get('npc','sprite').id,'npc');
    const edited = structuredClone(project);
    const event = edited.world.maps.town.events[0];
    event.x = 2;
    delete event.sprite;
    assert.equal(authoring.sync(edited),world);
    assert.equal(world.get('npc','position').x,2);
    assert.equal(world.has('npc','sprite'),false);
    assert.equal(world.get('npc','event').event,event);
    edited.world.maps.town.events = [];
    authoring.sync(edited);
    assert.deepEqual([...world.query()],['player']);
    authoring.sync(project);
    assert.equal(world.has('npc','sprite'),true);
});

import {componentCommands} from './component-commands.js';

test('component commands update ECS and compatible project records', () => {
    const event = {entityId:'npc',x:1,y:1,sprite:'npc'};
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:{events:[event]}}}
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    const commands = componentCommands(world,'npc');
    commands.move(2,3);
    assert.equal(event.x,2);
    assert.equal(world.get('npc','position').y,3);
    commands.set('wander',{radius:2,speed:1});
    assert.deepEqual(event.wander,{radius:2,speed:1});
    commands.set('dialogue',[{lines:['Hello']}]);
    assert.deepEqual(event.nodes,[{lines:['Hello']}]);
    commands.remove('sprite');
    assert.equal(world.has('npc','sprite'),false);
    assert.equal(Object.hasOwn(event,'sprite'),false);
    assert.equal(event.kind,'character');
    authoring.sync(project);
    assert.equal(world.get('npc','category').kind,'character');
    assert.throws(()=>commands.remove('position'));
});

import {playerCommands} from './player-commands.js';

test('player commands synchronize components and scenario settings', () => {
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{},items:{tonic:{}}},
        world:{maps:{town:{events:[]}}}
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    const commands = playerCommands(world,project.scenario);
    commands.setHealth(20);
    commands.setAttack(5);
    commands.setSpeed(3.5);
    commands.setItem('tonic',2);
    assert.deepEqual(world.get('player','health'),{hp:20,maxHp:20});
    assert.equal(project.scenario.attack,5);
    assert.equal(project.scenario.moveSpeed,3.5);
    assert.deepEqual(project.scenario.bag,{tonic:2});
    authoring.sync(project);
    assert.equal(commands.get('inventory').bag.tonic,2);
    commands.setItem('tonic',0);
    assert.deepEqual(project.scenario.bag,{});
    assert.throws(()=>commands.setHealth(0));
    assert.throws(()=>commands.setItem('missing',1));
});

import {mapEntityCommands} from './map-entity-commands.js';
test('map entity lifecycle updates authoring world immediately',()=>{
    const map = {events:[]};
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:map}}
    };
    const world = createAuthoringWorld().sync(project);
    const commands = mapEntityCommands(project,map,world);
    const npc = commands.create({x:1,y:2,sprite:'npc'});
    const duplicate = commands.create(npc);
    assert.notEqual(npc.entityId,duplicate.entityId);
    assert.equal(world.get(npc.entityId,'sprite').id,'npc');
    commands.remove(npc);
    assert.equal(world.has(npc.entityId,'position'),false);
    assert.equal(world.get(duplicate.entityId,'event').index,0);
    commands.spawn(3,4);
    assert.deepEqual(world.get('player','position'),{map:'town',x:3,y:4});
    assert.deepEqual(project.scenario.spawn,{map:'town',x:3,y:4});
});

import {characterCommands} from './character-commands.js';
test('resource deletion uses shared ECS entity lifecycle',()=>{
    const event = {entityId:'npc',x:1,y:1,sprite:'npc'};
    const map = {events:[event]};
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:map}}
    };
    const world = createAuthoringWorld().sync(project);
    const commands = characterCommands(project,action=>action(),{},'character',world);
    commands.remove({value:event});
    assert.equal(world.has('npc','position'),false);
    assert.deepEqual(map.events,[]);
});

import {History} from './history.js';
test('native editor history preserves custom entity components',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    };
    const authoring = createAuthoringWorld();
    authoring.sync(project);
    authoring.world.set('npc','custom',{value:42});
    const history = new History();
    history.checkpoint(authoring.snapshot(project));
    authoring.world.get('npc','custom').value=99;
    const previous = history.undo(authoring.snapshot(project));
    const restored = authoring.restore(previous);
    assert.equal(authoring.world.get('npc','custom').value,42);
    authoring.restore(history.redo(authoring.snapshot(restored)));
    assert.equal(authoring.world.get('npc','custom').value,99);
});

test('unchanged legacy fields do not overwrite native component edits',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    };
    const authoring = createAuthoringWorld();
    authoring.sync(project);
    authoring.world.set('player','health',{hp:20,maxHp:20});
    authoring.world.remove('npc','sprite');
    authoring.sync(project);
    assert.equal(authoring.world.get('player','health').maxHp,20);
    assert.equal(authoring.world.has('npc','sprite'),false);
    const native = authoring.snapshot(project);
    assert.equal(native.entities.find(e=>e.id==='player').components.health.maxHp,20);
    assert.equal(Object.hasOwn(native.entities.find(e=>e.id==='npc').components,'sprite'),false);
    project.scenario.hp=30;
    authoring.sync(project);
    assert.equal(authoring.world.get('player','health').maxHp,30);
});

test('native world projects entity membership and component values into map views',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    world.destroy('npc');
    world.create('replacement');
    world.set('replacement','position',{mapId:'town',x:2,y:3});
    world.set('replacement','sprite',{id:'Chest'});
    world.set('player','health',{hp:25,maxHp:25});
    // A native entity may exist before its compatibility source is attached.
    authoring.projectViews(project);
    assert.equal(project.scenario.hp,25);
    assert.deepEqual(project.world.maps.town.events.map(e=>e.entityId),['replacement']);
    assert.equal(project.world.maps.town.events[0].sprite,'Chest');
});

test('map version replacement preserves entities and custom components outside selected map',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{
            town:{events:[{entityId:'old',x:1,y:1}]},
            farm:{events:[{entityId:'farmer',x:2,y:2}]}
        }}
    };
    const authoring = createAuthoringWorld();
    authoring.sync(project);
    authoring.world.set('farmer','custom',{value:42});
    const next = authoring.replaceMap(project,'town',{events:[{entityId:'new',x:3,y:3}]});
    assert.equal(authoring.world.has('old','position'),false);
    assert.equal(authoring.world.has('new','position'),true);
    assert.deepEqual(authoring.world.get('farmer','custom'),{value:42});
    assert.equal(next.world.maps.town.events[0].entityId,'new');
    assert.equal(next.scenario.spawn.map,'town');
});

test('native restore preserves additional fields in known components',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    };
    const authoring = createAuthoringWorld();
    authoring.sync(project);
    authoring.world.set('npc','sprite',{id:'npc',tint:'blue'});
    authoring.world.set('player','attack',{power:2,critical:0.1});
    const restored = authoring.restore(authoring.snapshot(project));
    assert.equal(authoring.world.get('npc','sprite').tint,'blue');
    assert.equal(authoring.world.get('player','attack').critical,0.1);
    assert.equal(authoring.snapshot(restored).entities.find(e=>e.id==='npc').components.sprite.tint,'blue');
});

test('render reconciliation preserves native membership and extended component fields',()=>{
    const project = {
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'old',x:1,y:1}]}}}
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    world.destroy('old');
    world.create('new');
    world.set('new','position',{mapId:'town',x:2,y:2});
    world.set('new','sprite',{id:'Chest',tint:'blue'});
    authoring.sync(project);
    authoring.projectViews(project);
    assert.deepEqual(project.world.maps.town.events.map(e=>e.entityId),['new']);
    assert.equal(authoring.snapshot(project).entities.find(e=>e.id==='new').components.sprite.tint,'blue');
});

test('player command edits preserve extended fields through reconciliation',()=>{
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{},items:{tonic:{}}},
        world:{maps:{town:{events:[]}}}
    };
    const authoring = createAuthoringWorld();
    const world = authoring.sync(project);
    world.set('player','attack',{power:2,critical:0.1});
    world.set('player','health',{hp:10,maxHp:10,armor:3});
    world.set('player','inventory',{bag:{},capacity:12});
    const commands = playerCommands(world,project.scenario);
    commands.setAttack(5);
    commands.setHealth(20);
    commands.setItem('tonic',2);
    authoring.sync(project);
    authoring.projectViews(project);
    assert.deepEqual(commands.get('attack'),{power:5,critical:0.1});
    assert.deepEqual(commands.get('health'),{hp:20,maxHp:20,armor:3});
    assert.deepEqual(commands.get('inventory'),{bag:{tonic:2},capacity:12});
});

import {protectedPositions} from './collision-model.js';
import {references} from './resource-commands.js';
test('collision protection and resource references read unprojected ECS changes',()=>{
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:{events:[]}}}
    };
    const world = createAuthoringWorld().sync(project);
    world.set('player','position',{map:'town',x:2,y:2});
    world.set('player','inventory',{bag:{tonic:1}});
    world.create('gate');
    world.set('gate','position',{mapId:'town',x:3,y:3});
    world.set('gate','interaction',{pass:true,to:{map:'town',x:4,y:4}});
    world.set('gate','dialogue',[{enemy:'slime',effects:[{quest:'rescue'}]}]);
    assert.deepEqual(protectedPositions(project,'town',world),new Set(['2,2','3,3','4,4']));
    assert.ok(references(project,'Items','tonic',world).length);
    assert.ok(references(project,'Enemies','slime',world).length);
    assert.ok(references(project,'Quests','rescue',world).length);
});

test('native cell queries and duplication preserve custom components',()=>{
    const map = {events:[]};
    const project = {
        scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,bag:{}},
        world:{maps:{town:map}}
    };
    const world = createAuthoringWorld().sync(project);
    const commands = mapEntityCommands(project,map,world);
    const npc = commands.create({x:1,y:2,sprite:'npc'});
    world.set(npc.entityId,'custom',{nested:{value:42}});
    const copy = commands.duplicate(npc.entityId);
    assert.notEqual(copy.entityId,npc.entityId);
    assert.deepEqual(world.get(copy.entityId,'custom'),{nested:{value:42}});
    world.get(copy.entityId,'custom').nested.value=10;
    assert.equal(world.get(npc.entityId,'custom').nested.value,42);
    assert.deepEqual(new Set(commands.at(1,2)),new Set([npc.entityId,copy.entityId]));
    assert.equal(componentCommands(world,npc.entityId).occupied('town',0,0),true);
});

test('native projection ignores stale legacy fields and preserves world membership',()=>{
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore({
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    });
    const world = authoring.world;
    world.destroy('npc');
    world.create('new');
    world.set('new','position',{mapId:'town',x:2,y:2});
    world.set('new','sprite',{id:'Chest',tint:'blue'});
    world.set('player','attack',{power:9,critical:0.2});
    project.scenario.attack=99;
    authoring.projectViews(project);
    assert.equal(project.scenario.attack,9);
    assert.deepEqual(project.world.maps.town.events.map(e=>e.entityId),['new']);
    assert.deepEqual(world.get('new','sprite'),{id:'Chest',tint:'blue'});
    assert.deepEqual(world.get('player','attack'),{power:9,critical:0.2});
    assert.equal(world.has('npc','position'),false);
});

test('native property commands do not write compatibility fields',()=>{
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore({
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{},items:{tonic:{}}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    });
    const world = authoring.world;
    const player = playerCommands(world,project.scenario,{projectLegacy:false});
    const npc = componentCommands(world,'npc',{projectLegacy:false});
    player.setHealth(30);
    player.setItem('tonic',2);
    npc.move(3,4);
    npc.set('sprite',{id:'Chest'});
    assert.equal(project.scenario.hp,10);
    assert.deepEqual(project.scenario.bag,{});
    assert.equal(project.world.maps.town.events[0].x,1);
    assert.equal(project.world.maps.town.events[0].sprite,'npc');
    authoring.projectViews(project);
    assert.equal(project.scenario.hp,30);
    assert.equal(project.scenario.bag.tonic,2);
    assert.equal(project.world.maps.town.events[0].x,3);
    assert.equal(project.world.maps.town.events[0].sprite,'Chest');
});

test('native lifecycle commands leave legacy collections untouched until projection',()=>{
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore({
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc'}]}}}
    });
    const world = authoring.world;
    const map = project.world.maps.town;
    const commands = mapEntityCommands(project,map,world,{projectLegacy:false});
    const created = commands.create({x:2,y:2,sprite:'Chest'});
    commands.remove('npc');
    commands.spawn(3,3);
    assert.deepEqual(map.events.map(event=>event.entityId),['npc']);
    assert.equal(project.scenario.spawn.x,0);
    assert.deepEqual(commands.at(2,2),[created.entityId]);
    authoring.projectViews(project);
    assert.deepEqual(map.events.map(event=>event.entityId),[created.entityId]);
    assert.equal(project.scenario.spawn.x,3);
});

test('native metadata is authoritative over compatibility event fields',()=>{
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore({
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc',kind:'character'}]}}}
    });
    const world = authoring.world;
    world.set('npc','metadata',{kind:'character',label:'Merchant'});
    project.world.maps.town.events[0].label='Stale';
    const snapshot=authoring.snapshot(project);
    assert.equal(snapshot.entities.find(entity=>entity.id==='npc').components.metadata.label,'Merchant');
    authoring.projectViews(project);
    assert.equal(project.world.maps.town.events[0].label,'Merchant');
});

test('native editor restoration and projection do not retain event components',()=>{
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore({
        version:1,id:'test',scenario:{spawn:{map:'town',x:0,y:0},hp:10,attack:2,moveSpeed:4,bag:{}},
        world:{maps:{town:{events:[{entityId:'npc',x:1,y:1,sprite:'npc',when:{item:'key'}}]}}}
    });
    const world = authoring.world;
    assert.equal(world.has('npc','event'),false);
    const commands = mapEntityCommands(project,project.world.maps.town,world,{projectLegacy:false});
    const copy = commands.duplicate('npc',{x:2,y:2});
    authoring.projectViews(project);
    assert.equal(world.has(copy.entityId,'event'),false);
    assert.equal(world.has('npc','event'),false);
    assert.equal(project.world.maps.town.events.length,2);
    assert.equal(references(project,'Items','key',world).length,2);
    authoring.restore(authoring.snapshot(project));
    assert.equal([...world.query('event')].length,0);
});
