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
