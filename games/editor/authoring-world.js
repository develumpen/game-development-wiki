import {applyMapVersion} from '../engine/map-ecs.js';
import {encodeAuthoringWorld,decodeProject} from '../engine/project-ecs.js';
import {World} from '../engine/ecs.js';
import {Component} from '../engine/scene-ecs.js';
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
        const project = decodeProject(native);
        for (const id of [...world.query()]) {
            world.destroy(id);
        }
        for (const {id,components} of native.entities) {
            world.create(id);
            for (const [type,value] of Object.entries(components)) {
                const restored = structuredClone(value);
                if (id === 'player' && type === 'health') {
                    restored.hp = restored.maxHp;
                }
                world.set(id,type,restored);
            }
        }
        projectViews(project);
        return project;
    }

    function projectViews(project) {
        const projection = decodeProject(snapshot(project));
        Object.assign(project.scenario,projection.scenario);
        for (const [mapId,map] of Object.entries(project.world.maps)) {
            map.events = projection.world.maps[mapId].events;
            for (const event of map.events) {
                if (!world.has(event.entityId,Component.category)) {
                    world.set(event.entityId,Component.category,{kind:eventKind(event)});
                }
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

    return {world,restore,snapshot,projectViews,replaceMap};
}
