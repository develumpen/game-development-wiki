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

import './rpg.js';
import {addEvent} from './scene-ecs.js';
function createGame(data,records) {
    if (!records) {
        const world = new World();
        for (const [mapId,map] of Object.entries(data.maps)) {
            for (const event of map.events ?? []) {
                addEvent(world,event.entityId,event,{mapId,retainSource:false});
            }
            delete map.events;
        }
        records = serializeWorld(world);
    }
    return new globalThis.TileRPG(data,records);
}
test('runtime uses authored IDs across movement, dialogue and restore',()=>{
    const event={entityId:'npc:one',x:2,y:1,nodes:[{lines:['Hello']}]};
    const game=createGame({
        spawn:{map:'town',x:1,y:1},hp:10,attack:2,bag:{},items:{},quests:{},enemies:{},
        maps:{town:{tiles:['....','....','....'],events:[event]}},solid:[]
    });
    assert.equal(game.world.has('npc:one','event'),false);
    assert.equal(game.authoredEvents,undefined);
    assert.equal(game.events()[0].entityId,event.entityId);
    assert.deepEqual(game.events()[0].nodes,event.nodes);
    assert.notEqual(game.world.get('npc:one','dialogue'),event.nodes);
    game.motion.set(event,{x:2,y:1});
    assert.equal(game.world.get('npc:one','motion').x,2);
    game.updateMovement(1,0,0.05);
    assert.equal(game.state.x,1.2);
    const snapshot=game.snapshot();
    game.interact(event);
    assert.equal(game.lines[0],'Hello');
    game.restore(snapshot);
    assert.equal(game.world.has('npc:one','dialogue'),true);
    assert.equal(game.motion.get(event),undefined);
    assert.ok(serializeWorld(game.world).some(e=>e.id==='npc:one'));
});

import {wanderSystem} from './wander.js';
import {runSystems} from './ecs.js';
test('systems run in declared order',()=>{
    const world=new World();
    const order=[];
    runSystems(world,[(w,c)=>c.push('movement'),(w,c)=>c.push('wander')],order);
    assert.deepEqual(order,['movement','wander']);
});
test('wandering respects collision overrides and active entity IDs',()=>{
    const world=new World();
    world.create('player');
    world.set('player','position',{x:0,y:0});
    world.create('npc');
    world.set('npc','position',{x:2,y:2});
    world.set('npc','interaction',{});
    world.set('npc','wander',{radius:2,speed:1});
    world.set('npc','motion',{x:2,y:2,wait:0});
    const map={tiles:['.....','.....','.....','.....'],layers:{collision:[[],[],[null,null,null,true]]}};
    const context={map,solid:[],active:new Set(['npc']),player:'player',dt:.1,random:()=>0};
    wanderSystem(world,context);
    assert.equal(world.get('npc','motion').x,2);
    assert.equal(world.get('npc','motion').tx,undefined);
    map.layers.collision[2][3]=false;
    world.get('npc','motion').wait=0;
    wanderSystem(world,context);
    assert.equal(world.get('npc','motion').x,2.1);
});

import {movePlayer} from './movement-systems.js';
import {attackEntity, retaliation} from './combat-systems.js';
test('player locomotion is independent of the RPG facade', () => {
    const world = new World();
    world.create('player');
    world.set('player', 'position', {x:1,y:1});
    world.set('player', 'locomotion', {speed:4,facing:[0,-1]});
    movePlayer(world, {player:'player',map:{tiles:['....','....','....']},
        solid:[],active:new Set(),dx:1,dy:0,dt:0.05});
    assert.equal(world.get('player','position').x,1.2);
    assert.deepEqual(world.get('player','locomotion').facing,[1,0]);
});
test('combat uses attack components and guard reduces retaliation', () => {
    const world = new World();
    for (const id of ['player','enemy']) {
        world.create(id);
        world.set(id,'health',{hp:10,maxHp:10});
        world.set(id,'attack',{power:4});
    }
    assert.equal(attackEntity(world,'player','enemy'),6);
    assert.equal(retaliation(world,'enemy','player',3,true),3);
    assert.equal(world.get('player','health').hp,7);
});

import {applyEffects, matchesCondition, activeEvents, findInteraction, selectDialogue} from './interaction-systems.js';
test('interaction queries and quest effects operate on components', () => {
    const game = createGame({
        spawn:{map:'town',x:1,y:1},hp:10,attack:2,bag:{},items:{},quests:{},enemies:{},
        maps:{town:{tiles:['....','....','....'],events:[
            {entityId:'npc',x:2,y:1,nodes:[{when:{flag:'ready'},lines:['Ready']},{lines:['Wait']}]}
        ]}},solid:[]
    });
    const {world,playerEntity:player} = game;
    game.facing = [1,0];
    assert.equal(findInteraction(world,player,activeEvents(world,player)),'npc');
    assert.equal(selectDialogue(world,player,'npc').lines[0],'Wait');
    const notifications = [];
    applyEffects(world,player,[{item:'key'},{flag:'ready'},{quest:'q',status:'active'}],
        event=>notifications.push(event));
    assert.equal(matchesCondition(world,player,{item:'key',flag:'ready'}),true);
    assert.equal(selectDialogue(world,player,'npc').lines[0],'Ready');
    assert.equal(world.get(player,'progress').quests.q,'active');
    assert.equal(notifications.length,2);
    game.interact(game.nearbyEvent());
    assert.equal(world.get(player,'session').mode,'dialog');
    assert.deepEqual(world.get(player,'conversation').lines,['Ready']);
});

import {encodeSave, decodeSave} from './ecs-save.js';
import './save.js';
test('ECS save slots reject legacy snapshots and restore player components', () => {
    const game = createGame({
        spawn:{map:'town',x:1,y:1},hp:10,attack:2,bag:{},items:{},quests:{},enemies:{},
        maps:{town:{tiles:['....','....','....'],events:[]}},solid:[]
    });
    const data = new Map();
    const store = new globalThis.RPGSaveStore('test',()=>({
        getItem:key=>data.get(key) ?? null,
        setItem:(key,value)=>data.set(key,value)
    }));
    const original = game.snapshot();
    assert.deepEqual(decodeSave(encodeSave(original)),original);
    data.set(store.slotKey(1),JSON.stringify({format:1,game:'test',savedAt:1,snapshot:original}));
    assert.equal(store.read(game,1).status,'error');
    game.state.hp = 7;
    assert.equal(store.save(game,2).status,'ready');
    const stored = JSON.parse(data.get(store.slotKey(2))).snapshot;
    assert.equal(stored.version,3);
    assert.equal(stored.entities[0].components.health.hp,7);
    game.state.hp = 3;
    assert.equal(store.load(game,2).status,'ready');
    assert.equal(game.world.get(game.playerEntity,'health').hp,7);
    assert.equal(store.load(game,1).status,'error');
    assert.equal(game.state.hp,7);
    assert.throws(()=>game.validateSnapshot({version:3,entities:[]}));
});

import {beginDialogue,advanceDialogue,chooseDialogue} from './dialogue-system.js';
test('dialogue transitions operate on session and conversation components',()=>{
    const world = new World();
    const player = world.create('player');
    world.set(player,'session',{mode:'world',cursor:0});
    world.set(player,'conversation',{lines:[],choices:[],choiceJournal:null});
    const lines = ['First','Second'];
    beginDialogue(world,player,lines);
    assert.equal(world.get(player,'session').mode,'dialog');
    assert.equal(advanceDialogue(world,player),false);
    assert.equal(advanceDialogue(world,player),true);
    assert.deepEqual(lines,['First','Second']);
    const choice = {label:'Continue'};
    world.get(player,'conversation').choices = [choice];
    world.get(player,'session').mode = 'choice';
    assert.deepEqual(chooseDialogue(world,player),{choice,journal:null});
    assert.equal(world.get(player,'session').mode,'world');
});

import {questDetails,recordQuestDialogue,recordVictory,enemyRecords} from './progress-system.js';
test('quest journal and encounter records use progress components',()=>{
    const world = new World();
    const player = world.create('player');
    world.set(player,'progress',{flags:{},quests:{seeds:'active'},questLog:{},defeated:{}});
    const data = {quests:{seeds:'Seeds'},maps:{town:{name:'Town'}},enemies:{slime:{name:'Slime'}}};
    const node = {lines:['Find seeds'],effects:[{quest:'seeds',status:'active'}]};
    recordQuestDialogue(world,player,data,node,'town');
    recordQuestDialogue(world,player,data,node,'town');
    assert.equal(questDetails(world,player,data,'seeds').conversations.length,1);
    recordVictory(world,player,'slime');
    recordVictory(world,player,'slime');
    assert.deepEqual(enemyRecords(world,player,data),[{id:'slime',count:2,name:'Slime'}]);
});

import {resolveCombatTurn} from './combat-systems.js';
test('combat turns resolve independently of RPG facade',()=>{
    const world = new World();
    const player = world.create('player');
    const enemy = world.create('enemy');
    world.set(player,'health',{hp:10,maxHp:10});
    world.set(player,'attack',{power:4});
    world.set(player,'battle',{turn:0,message:''});
    world.set(player,'session',{mode:'combat'});
    world.set(enemy,'health',{hp:8,maxHp:8});
    world.set(enemy,'attack',{power:3});
    assert.equal(resolveCombatTurn(world,player,enemy,'Medicine'),'cancelled');
    assert.equal(world.get(player,'battle').turn,0);
    assert.equal(resolveCombatTurn(world,player,enemy,'Attack'),'continue');
    assert.equal(world.get(enemy,'health').hp,4);
    assert.equal(world.get(player,'health').hp,7);
    assert.equal(resolveCombatTurn(world,player,enemy,'Guard'),'continue');
    assert.equal(world.get(player,'health').hp,6);
    assert.equal(resolveCombatTurn(world,player,enemy,'Attack'),'victory');
    assert.equal(world.get(player,'battle').turn,2);
});

import {occupiedCells} from './collision-system.js';
test('ECS occupancy uses active moving entities and excludes gates',()=>{
    const world = new World();
    for (const id of ['npc','gate','inactive']) {
        world.create(id);
        world.set(id,'position',{x:1,y:1});
        world.set(id,'interaction',{pass:id==='gate'});
    }
    world.set('npc','motion',{x:2.1,y:3});
    const active = new Set(['npc','gate']);
    assert.deepEqual([...occupiedCells(world,active)],['2:3']);
    assert.equal(occupiedCells(world,active,'npc').size,0);
});

import {interactionData,interactionOf} from './scene-ecs.js';
test('interaction components isolate runtime behavior from authored event data',()=>{
    const world = new World();
    const id = world.create('gate');
    const event = {pass:true,when:{flag:'open'},to:{map:'town',x:1,y:2}};
    world.set(id,'event',{event});
    world.set(id,'interaction',interactionData(event));
    event.pass = false;
    event.to.x = 9;
    assert.equal(interactionOf(world,id).pass,true);
    assert.equal(interactionOf(world,id).to.x,1);
});

test('entity ID interactions support dialogue and map transitions',()=>{
    const game = createGame({
        spawn:{map:'town',x:1,y:1},hp:10,attack:2,bag:{},items:{},quests:{},enemies:{},
        maps:{
            town:{tiles:['....','....','....'],events:[
                {entityId:'npc',x:2,y:1,nodes:[{lines:['Hello']}]},
                {entityId:'gate',x:1,y:2,pass:true,to:{map:'farm',x:1,y:1}}
            ]},
            farm:{tiles:['....','....','....'],events:[]}
        },solid:[]
    });
    game.facing = [1,0];
    assert.equal(game.nearbyEntity(),'npc');
    game.button('a');
    assert.equal(game.lines[0],'Hello');
    game.advance();
    game.interactEntity('gate');
    assert.equal(game.world.get(game.playerEntity,'position').map,'farm');
    assert.equal(game.nearbyEntity(),null);
});

test('runtime initializes serialized scene components and restores them on reset',()=>{
    const records = [{id:'npc',components:{
        position:{mapId:'town',x:2,y:1},
        interaction:{pass:false},
        dialogue:[{lines:['Serialized']}],
        custom:{value:42}
    }}];
    const game = createGame({
        spawn:{map:'town',x:1,y:1},hp:10,attack:2,bag:{},items:{},quests:{},enemies:{},
        maps:{town:{tiles:['....','....','....']}},solid:[]
    },records);
    game.facing = [1,0];
    game.button('a');
    assert.equal(game.lines[0],'Serialized');
    assert.deepEqual(game.world.get('npc','custom'),{value:42});
    game.world.get('npc','dialogue')[0].lines[0]='Changed';
    game.reset();
    assert.equal(game.world.get('npc','dialogue')[0].lines[0],'Serialized');
    assert.equal(game.world.has('npc','event'),false);
});

import {initialPlayerState,initializePlayerComponents,createRuntimeState} from './runtime-state.js';
test('native player components take precedence over legacy defaults',()=>{
    const data = {spawn:{map:'town',x:0,y:0},hp:10,attack:1,bag:{},moveSpeed:2};
    const records = [{id:'player',components:{
        position:{map:'town',x:2,y:3},health:{maxHp:30},
        attack:{power:5},locomotion:{speed:6},inventory:{bag:{tonic:2}},
        custom:{value:42}
    }}];
    const runtime = createRuntimeState(initialPlayerState(data,records));
    initializePlayerComponents(runtime.world,runtime.player,data,records);
    assert.equal(runtime.state.hp,30);
    assert.equal(runtime.state.x,2);
    assert.equal(runtime.world.get('player','attack').power,5);
    assert.equal(runtime.world.get('player','locomotion').speed,6);
    assert.deepEqual(runtime.state.bag,{tonic:2});
    runtime.world.get('player','custom').value=0;
    assert.equal(records[0].components.custom.value,42);
});

import {eventView as nativeEventView} from './scene-ecs.js';
test('runtime event views reflect live components without cached records',()=>{
    const world = new World();
    world.create('npc');
    world.set('npc','position',{mapId:'town',x:1,y:2});
    world.set('npc','interaction',{pass:false});
    world.set('npc','metadata',{kind:'character'});
    world.set('npc','dialogue',[{lines:['Hello']}]);
    const first = nativeEventView(world,'npc');
    first.nodes[0].lines[0]='Changed outside ECS';
    world.set('npc','position',{mapId:'town',x:3,y:4});
    const next = nativeEventView(world,'npc');
    assert.equal(next.x,3);
    assert.equal(next.nodes[0].lines[0],'Hello');
    world.destroy('npc');
    assert.equal(nativeEventView(world,'npc'),undefined);
});

test('runtime preserves extended player fields without overwriting live values',()=>{
    const data = {spawn:{map:'town',x:1,y:2},hp:10,attack:2,moveSpeed:4,bag:{}};
    const records = [{id:'player',components:{health:{maxHp:20,armor:3},inventory:{bag:{},capacity:12},position:{map:'town',x:1,y:2,layer:1}}}];
    const {world,player,state} = createRuntimeState(initialPlayerState(data,records));
    state.hp = 7;
    initializePlayerComponents(world,player,data,records);
    assert.equal(state.hp,7);
    assert.equal(world.get(player,'health').armor,3);
    assert.equal(world.get(player,'inventory').capacity,12);
    assert.equal(world.get(player,'position').layer,1);
});
