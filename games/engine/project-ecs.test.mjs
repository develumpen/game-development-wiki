import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { worldMap } from './maps.js';

async function willowbrook() {
    const file = new URL('../willowbrook/project.json', import.meta.url);
    return JSON.parse(await readFile(file, 'utf8'));
}

test('editor round trips native records without duplicating entity state', async () => {
    const source = await willowbrook();
    const authoring = createAuthoringWorld();
    const project = authoring.restore(source);
    assert.ok(!Object.hasOwn(project, 'entities'));
    assert.ok(Object.values(project.world.maps).every(map => !Object.hasOwn(map, 'events')));
    const snapshot = authoring.snapshot(project);
    assert.deepEqual(compileNativeProject(snapshot), compileNativeProject(source));
    const restored = authoring.restore(JSON.parse(JSON.stringify(snapshot)));
    assert.deepEqual(authoring.snapshot(restored), snapshot);
    const before = authoring.snapshot(restored);
    snapshot.entities.find(record => record.id !== 'player').components.position.mapId = 'missing-map';
    assert.throws(() => authoring.restore(snapshot), /Unknown entity map/);
    assert.deepEqual(authoring.snapshot(restored), before);
    assert.notEqual(authoring.world.get(snapshot.entities[1].id, 'position').mapId, 'missing-map');
});

import {createCartridgeStore} from './cartridge-store.js';
test('cartridge versions share storage and preserve independent snapshots',async()=>{
    const values = new Map();
    const storage = {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
    const editor = createCartridgeStore(storage);
    const consoleStore = createCartridgeStore(storage);
    const project = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    editor.save(project,'v1');
    project.scenario.title = 'Edited Willowbrook';
    editor.save(project,'v2');
    assert.equal(consoleStore.list().length,2);
    assert.notEqual(consoleStore.loadNative(project.id,'v1').scenario.title,project.scenario.title);
    assert.equal(consoleStore.loadNative(project.id,'v2').scenario.title,project.scenario.title);
    assert.throws(()=>editor.save(project,'v1'),/already exists/);
    editor.save(project,'v1',{replace:true});
    assert.equal(consoleStore.loadNative(project.id,'v1').scenario.title,project.scenario.title);
    editor.remove(project.id,'v2');
    assert.throws(()=>consoleStore.loadNative(project.id,'v2'),/unavailable/);
});

import {createAuthoringWorld} from '../editor/authoring-world.js';
test('project encoding reads edited components from authoring world',async()=>{
    const authoring = createAuthoringWorld();
    const project = authoring.restore(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    const world = authoring.world;
    const hp = world.get('player', 'health').maxHp;
    world.set('player','health',{hp:hp+5,maxHp:hp+5});
    const encoded = authoring.snapshot(project);
    const player = encoded.entities.find(record => record.id === 'player');
    assert.deepEqual(player.components.health, { maxHp: hp + 5 });
    assert.ok(!Object.hasOwn(project.scenario, 'hp'));
    const id = [...world.query('sprite','interaction')][0];
    world.remove(id,'sprite');
    const record = authoring.snapshot(project).entities.find(entity=>entity.id===id);
    assert.equal(Object.hasOwn(record.components,'sprite'),false);
});

test('native cartridge storage preserves additional components',async()=>{
    const project = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    project.entities[0].components.custom = {value:42};
    const values = new Map();
    const store = createCartridgeStore({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
    store.save(project,'native');
    assert.deepEqual(store.loadNative(project.id,'native'),project);
});

import {encodeAuthoringWorld} from './project-ecs.js';
test('direct authoring serialization uses world membership and custom components',async()=>{
    const authoring = createAuthoringWorld();
    const project = authoring.restore(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    const world = authoring.world;
    const removed = [...world.query('interaction')][0];
    world.destroy(removed);
    const mapId = Object.keys(project.world.maps)[0];
    world.create('native-only');
    world.set('native-only','position',{mapId,x:1,y:1});
    world.set('native-only','custom',{value:42});
    const native = encodeAuthoringWorld(project,world);
    assert.ok(!native.entities.some(e=>e.id===removed));
    assert.deepEqual(native.entities.find(e=>e.id==='native-only').components.custom,{value:42});
    authoring.restore(native);
    assert.equal(world.get('native-only', 'position').mapId, mapId);
});

import {compileNativeProject} from './project.js';
import {encodeMapVersion,applyMapVersion} from './map-ecs.js';
test('native compilation and map versions retain terrain-only maps',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const definition = compileNativeProject(native);
    assert.ok(Object.values(definition.maps).every(map=>!Object.hasOwn(map,'events')));
    const mapId = Object.keys(native.world.maps)[0];
    const version = encodeMapVersion(native,mapId);
    const entity = version.entities[0];
    entity.components.custom = {value:42};
    const next = applyMapVersion(native,mapId,version);
    assert.deepEqual(next.entities.find(record=>record.id===entity.id).components.custom,{value:42});
    assert.doesNotThrow(()=>compileNativeProject(next));
});

import {readNativeProject} from './project.js';
test('native file import preserves custom components and rejects legacy projects',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    native.entities[0].components.custom = {value:42};
    const file = value=>new Blob([JSON.stringify(value)],{type:'application/json'});
    assert.deepEqual(await readNativeProject(file(native)),native);
    await assert.rejects(()=>readNativeProject(file({ ...native, version: 1 })),/Invalid native project/);
    native.entities[0].components.position.x = -1;
    await assert.rejects(()=>readNativeProject(file(native)),/Invalid entity position/);
});

test('native map replacement rejects duplicate entity identities across maps',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const source = native.entities.find(record=>record.components.position?.mapId);
    const mapId = Object.keys(native.world.maps).find(id=>id!==source.components.position.mapId);
    const version = encodeMapVersion(native,mapId);
    const duplicate = structuredClone(source);
    duplicate.components.position.mapId = mapId;
    version.entities.push(duplicate);
    assert.throws(()=>applyMapVersion(native,mapId,version));
    assert.equal(native.entities.filter(record=>record.id===source.id).length,1);
});

import {createNativeStudyProject,studies} from '../../examples/study-maps.js';
test('all study projects initialize natively without losing player extensions',async()=>{
    const original = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    original.entities.find(record=>record.id==='player').components.custom = {value:42};
    for (const id of Object.keys(studies)) {
        const project = createNativeStudyProject(original,id);
        assert.equal(project.version,2);
        assert.deepEqual(Object.keys(project.world.maps),['main']);
        assert.equal(project.entities.length,1);
        assert.deepEqual(project.entities[0].components.custom,{value:42});
        assert.equal(project.entities[0].components.position.map,'main');
        assert.doesNotThrow(()=>compileNativeProject(project));
    }
});

test('native authoring snapshots retain metadata and category without event aliases',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const authoring = createAuthoringWorld();
    const project = authoring.restore(native);
    const id = native.entities.find(record=>record.id!=='player').id;
    authoring.world.set(id,'metadata',{title:'Native metadata'});
    authoring.world.set(id,'category',{kind:'object'});
    const snapshot = authoring.snapshot(project);
    const components = snapshot.entities.find(record=>record.id===id).components;
    assert.deepEqual(components.metadata,{title:'Native metadata'});
    assert.deepEqual(components.category,{kind:'object'});
    assert.equal(Object.hasOwn(components,'event'),false);
    authoring.restore(snapshot);
    assert.deepEqual(authoring.world.get(id,'category'),{kind:'object'});
});

test('world map follows live gate components on terrain-only maps', async () => {
    const source = await willowbrook();
    const authoring = createAuthoringWorld();
    authoring.restore(source);
    const world = authoring.world;
    const game = { world, data: compileNativeProject(source), state: {}, eligible: () => true };
    const routes = worldMap(game).routes;
    assert.ok(routes.length > 0);
    assert.ok(routes.every(route => route.open));
    game.eligible = () => false;
    assert.ok(worldMap(game).routes.every(route => !route.open));
    for (const id of world.query('interaction')) {
        world.remove(id, 'interaction');
    }
    assert.deepEqual(worldMap(game).routes, []);
});

test('native imports reject embedded event data', async () => {
    const project = await willowbrook();
    const map = Object.values(project.world.maps)[0];
    map.events = [];
    assert.throws(() => compileNativeProject(project), /Map events/);
    delete map.events;
    project.entities[1].components.event = {};
    assert.throws(() => compileNativeProject(project), /Legacy event/);
});

test('bundled Willowbrook contains canonical native interaction records',async()=>{
    const project = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    for (const {id,components} of project.entities) {
        if (id==='player') continue;
        assert.ok(Object.hasOwn(components,'metadata'));
        assert.ok(Object.hasOwn(components,'interaction'));
        assert.equal(Object.hasOwn(components,'event'),false);
    }
    assert.doesNotThrow(()=>compileNativeProject(project));
});

test('editor rejects older serialized gates',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const gate = native.entities.find(record=>record.components.interaction?.pass);
    gate.components.event = gate.components.interaction;
    delete gate.components.interaction;
    assert.throws(()=>createAuthoringWorld().restore(native),/Legacy event/);
});
