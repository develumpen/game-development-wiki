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
