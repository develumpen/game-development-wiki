import {encodeAuthoringWorld,decodeProject} from '../engine/project-ecs.js';
import {World} from '../engine/ecs.js';
import {Component, addEvent, interactionData} from '../engine/scene-ecs.js';
import {ensureEntityIds} from '../engine/entity-ids.js';
import {eventKind} from './event-kind.js';

// Keep one world per editor session; reconcile legacy project edits at render boundaries.
export function createAuthoringWorld() {
    const world = new World();
    const previous = new Map();

    function reconcile(id,type,value) {
        let fields = previous.get(id);
        if (!fields) {
            fields = new Map();
            previous.set(id,fields);
        }
        const signature = JSON.stringify(value);
        if (!fields.has(type) || fields.get(type) !== signature) {
            if (value === undefined) {
                world.remove(id,type);
            } else {
                world.set(id,type,structuredClone(value));
            }
            fields.set(type,signature);
        }
    }

    function sync(project) {
        const maps = project.world.maps;
        ensureEntityIds(maps);
        const retained = new Set(['player']);
        if (!world.has('player', Component.player)) {
            world.create('player');
            world.set('player', Component.player, {});
        }
        const scenario = project.scenario;
        reconcile('player', Component.position, {...scenario.spawn});
        reconcile('player', 'health', {hp:scenario.hp,maxHp:scenario.hp});
        reconcile('player', 'attack', {power:scenario.attack});
        reconcile('player', 'locomotion', {speed:scenario.moveSpeed ?? 4});
        reconcile('player', 'inventory', {bag:scenario.bag});
        for (const [mapId,map] of Object.entries(maps)) {
            map.events.forEach((event,index) => {
                const id = event.entityId;
                retained.add(id);
                if (!world.has(id, Component.position)) {
                    addEvent(world,id,event,{mapId,index,kind:eventKind(event)});
                }
                reconcile(id,Component.position,{mapId,x:event.x,y:event.y});
                world.set(id,Component.event,{event,index});
                reconcile(id,Component.interaction,interactionData(event));
                world.set(id,Component.category,{kind:eventKind(event)});
                for (const [type,value] of [
                    [Component.sprite,event.sprite ? {id:event.sprite} : undefined],
                    [Component.dialogue,event.nodes],
                    [Component.wander,event.wander],
                ]) {
                    reconcile(id,type,value);
                }
            });
        }
        for (const id of world.query()) {
            if (!retained.has(id)) {
                world.destroy(id);
                previous.delete(id);
            }
        }
        return world;
    }

    function replaceMap(project,mapId,map) {
        if (!Object.hasOwn(project.world.maps,mapId)) {
            throw Error('Unknown map: '+mapId);
        }
        const candidate = structuredClone(project);
        candidate.world.maps[mapId] = structuredClone(map);
        ensureEntityIds(candidate.world.maps);
        const native = encodeAuthoringWorld(project,world);
        const temporary = createAuthoringWorld();
        temporary.sync(candidate);
        const encoded = encodeAuthoringWorld(candidate,temporary.world);
        native.world.maps[mapId] = encoded.world.maps[mapId];
        native.entities = native.entities.filter(record=>record.components.position?.mapId !== mapId);
        native.entities.push(...encoded.entities.filter(record=>record.components.position?.mapId === mapId));
        return restore(native);
    }

    function restore(native) {
        const project = decodeProject(native);
        previous.clear();
        for (const id of [...world.query()]) {
            world.destroy(id);
        }
        sync(project);
        for (const {id,components} of native.entities ?? []) {
            for (const [type,value] of Object.entries(components)) {
                if (type !== Component.event && !world.has(id,type)) {
                    world.set(id,type,structuredClone(value));
                }
            }
        }
        return project;
    }

    function projectViews(project) {
        const projection = decodeProject(encodeAuthoringWorld(project,world));
        Object.assign(project.scenario,projection.scenario);
        for (const [mapId,map] of Object.entries(project.world.maps)) {
            map.events = projection.world.maps[mapId].events;
        }
        sync(project);
        return project;
    }

    function snapshot(project) {
        sync(project);
        return encodeAuthoringWorld(project,world);
    }

    return {world,sync,restore,snapshot,projectViews,replaceMap};
}
