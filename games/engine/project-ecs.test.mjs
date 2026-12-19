import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {encodeProject,decodeProject} from './project-ecs.js';
import {compileProject} from './project.js';
import {ensureEntityIds} from './entity-ids.js';

test('Willowbrook ECS project preserves authored data and compiles',async()=>{
    const original = decodeProject(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    ensureEntityIds(original.world.maps);
    const encoded = encodeProject(original);
    assert.equal(encoded.version,2);
    assert.equal(encoded.entities[0].id,'player');
    assert.ok(Object.values(encoded.world.maps).every(map=>!Object.hasOwn(map,'events')));
    const restored = decodeProject(JSON.parse(JSON.stringify(encoded)));
    assert.deepEqual(restored,original);
    assert.deepEqual(compileProject(encoded),compileProject(original));
    const entity = encoded.entities.find(record=>record.id!=='player');
    entity.components.position.mapId = 'missing-map';
    assert.throws(()=>decodeProject(encoded),/Unknown entity map/);
});

import {createCartridgeStore} from './cartridge-store.js';
test('cartridge versions share storage and preserve independent snapshots',async()=>{
    const values = new Map();
    const storage = {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
    const editor = createCartridgeStore(storage);
    const consoleStore = createCartridgeStore(storage);
    const project = decodeProject(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    editor.save(project,'v1');
    project.scenario.title = 'Edited Willowbrook';
    editor.save(encodeProject(project),'v2');
    assert.equal(consoleStore.list().length,2);
    assert.notEqual(consoleStore.load(project.id,'v1').scenario.title,project.scenario.title);
    assert.equal(consoleStore.load(project.id,'v2').scenario.title,project.scenario.title);
    assert.throws(()=>editor.save(project,'v1'),/already exists/);
    editor.save(project,'v1',{replace:true});
    assert.equal(consoleStore.load(project.id,'v1').scenario.title,project.scenario.title);
    editor.remove(project.id,'v2');
    assert.throws(()=>consoleStore.load(project.id,'v2'),/unavailable/);
});

import {createAuthoringWorld} from '../editor/authoring-world.js';
test('project encoding reads edited components from authoring world',async()=>{
    const project = decodeProject(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    const world = createAuthoringWorld().sync(project);
    const hp = project.scenario.hp;
    world.set('player','health',{hp:hp+5,maxHp:hp+5});
    const encoded = encodeProject(project,world);
    assert.equal(decodeProject(encoded).scenario.hp,hp+5);
    assert.equal(project.scenario.hp,hp);
    const id = [...world.query('sprite','event')][0];
    world.remove(id,'sprite');
    const record = encodeProject(project,world).entities.find(entity=>entity.id===id);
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
    const project = decodeProject(JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8')));
    const world = createAuthoringWorld().sync(project);
    const removed = [...world.query('event')][0];
    world.destroy(removed);
    const mapId = Object.keys(project.world.maps)[0];
    world.create('native-only');
    world.set('native-only','position',{mapId,x:1,y:1});
    world.set('native-only','custom',{value:42});
    const native = encodeAuthoringWorld(project,world);
    assert.ok(!native.entities.some(e=>e.id===removed));
    assert.deepEqual(native.entities.find(e=>e.id==='native-only').components.custom,{value:42});
    assert.ok(decodeProject(native).world.maps[mapId].events.some(e=>e.entityId==='native-only'));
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
test('native file import preserves custom components and accepts legacy projects',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    native.entities[0].components.custom = {value:42};
    const file = value=>new Blob([JSON.stringify(value)],{type:'application/json'});
    assert.deepEqual(await readNativeProject(file(native)),native);
    const migrated = await readNativeProject(file(decodeProject(native)));
    assert.equal(migrated.version,2);
    assert.doesNotThrow(()=>compileNativeProject(migrated));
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
    const authoring = createAuthoringWorld({nativeOnly:true});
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

test('legacy import emits native metadata and native encoding is idempotent',async()=>{
    const source = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const native = encodeProject(decodeProject(source));
    assert.ok(native.entities.filter(record=>record.id!=='player').every(record=>
        Object.hasOwn(record.components,'metadata')&&!Object.hasOwn(record.components,'event')));
    assert.deepEqual(encodeProject(native),native);
    assert.notEqual(encodeProject(native),native);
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

test('editor restores older serialized gates into native interaction components',async()=>{
    const native = JSON.parse(await readFile(new URL('../willowbrook/project.json',import.meta.url),'utf8'));
    const gate = native.entities.find(record=>record.components.interaction?.pass);
    const interaction = structuredClone(gate.components.interaction);
    gate.components.event = {...gate.components.metadata,...interaction};
    delete gate.components.metadata;
    delete gate.components.interaction;
    const authoring = createAuthoringWorld({nativeOnly:true});
    const project = authoring.restore(native);
    assert.deepEqual(authoring.world.get(gate.id,'interaction').to,interaction.to);
    assert.equal(authoring.world.get(gate.id,'interaction').pass,true);
    assert.equal(authoring.world.has(gate.id,'event'),false);
    assert.doesNotThrow(()=>compileNativeProject(authoring.snapshot(project)));
});
