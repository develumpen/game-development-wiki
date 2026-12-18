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
