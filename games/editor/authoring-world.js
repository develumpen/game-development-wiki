import {applyMapVersion} from '../engine/map-ecs.js';
import {encodeAuthoringWorld} from '../engine/project-ecs.js';
import {World} from '../engine/ecs.js';
import { deserializeWorld } from '../engine/ecs-serialization.js';
import { eventView } from '../engine/scene-ecs.js';
import {eventKind} from './event-kind.js';

// The editor owns one authoritative component world.
export function createAuthoringWorld() {
    const world = new World();

    function restore(native) {
        if (native?.version !== 2 || !Array.isArray(native.entities)) {
            throw Error('Native ECS project required');
        }
        if (native.entities.some(record=>Object.hasOwn(record.components,'event'))) {
            throw Error('Legacy event components are unsupported');
        }
        const { entities, ...settings } = native;
        const project = structuredClone(settings);
        const next = deserializeWorld(entities);
        for (const type of ['player', 'position', 'inventory', 'health', 'attack', 'locomotion']) {
            if (!next.has('player', type)) {
                throw Error('Missing component: ' + type);
            }
        }
        const health = next.get('player', 'health');
        health.hp = health.maxHp;
        for (const id of next.query()) {
            const position = next.get(id, 'position');
            const mapId = id === 'player' ? position?.map : position?.mapId;
            if (!Object.hasOwn(project.world.maps, mapId)) {
                throw Error('Unknown entity map: ' + mapId);
            }
            if (id !== 'player' && next.has(id, 'interaction') && !next.has(id, 'category')) {
                next.set(id, 'category', { kind: eventKind(eventView(next, id)) });
            }
        }

        // Validate first so a rejected restore leaves live command bindings intact.
        for (const id of [...world.query()]) {
            world.destroy(id);
        }
        for (const id of next.query()) {
            world.create(id);
            for (const type of next.componentTypes(id)) {
                world.set(id, type, next.get(id, type));
            }
        }
        return project;
    }

    function snapshot(project) {
        return encodeAuthoringWorld(project,world);
    }

    function replaceMap(project,mapId,map) {
        return restore(applyMapVersion(snapshot(project),mapId,map));
    }

    return {world,restore,snapshot,replaceMap};
}
