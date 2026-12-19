import {applyMapVersion} from '../engine/map-ecs.js';
import {encodeAuthoringWorld,decodeProject,encodeProject} from '../engine/project-ecs.js';
import {World} from '../engine/ecs.js';
import {Component, addEvent, interactionData} from '../engine/scene-ecs.js';
import {ensureEntityIds} from '../engine/entity-ids.js';
import {eventKind} from './event-kind.js';

// Keep one world per editor session; reconcile legacy project edits at render boundaries.
export function createAuthoringWorld({nativeOnly=false}={}) {
    const world = new World();
    const previous = new Map();

    function reconcile(id,type,value,observeOnly=false) {
        let fields = previous.get(id);
        if (!fields) {
            fields = new Map();
            previous.set(id,fields);
        }
        const signature = JSON.stringify(value);
        if (!fields.has(type) || fields.get(type) !== signature) {
            if (observeOnly) {
                fields.set(type,signature);
                return;
            }
            const current = world.get(id,type);
            if (value !== undefined && current !== undefined &&
                !Array.isArray(value) && typeof value === 'object' &&
                JSON.stringify(Object.fromEntries(Object.keys(value).map(key=>[key,current[key]]))) === signature) {
                fields.set(type,signature);
                return;
            }
            if (value === undefined) {
                world.remove(id,type);
            } else {
                world.set(id,type,structuredClone(value));
            }
            fields.set(type,signature);
        }
    }

    function sync(project,observeOnly=false) {
        const maps = project.world.maps;
        ensureEntityIds(maps);
        const retained = new Set(['player']);
        const priorIds = new Set(previous.keys());
        if (!world.has('player', Component.player)) {
            world.create('player');
            world.set('player', Component.player, {});
        }
        const scenario = project.scenario;
        reconcile('player', Component.position, {...scenario.spawn},observeOnly);
        reconcile('player', 'health', {hp:scenario.hp,maxHp:scenario.hp},observeOnly);
        reconcile('player', 'attack', {power:scenario.attack},observeOnly);
        reconcile('player', 'locomotion', {speed:scenario.moveSpeed ?? 4},observeOnly);
        reconcile('player', 'inventory', {bag:scenario.bag},observeOnly);
        for (const [mapId,map] of Object.entries(maps)) {
            map.events.forEach((event,index) => {
                const id = event.entityId;
                retained.add(id);
                if (!world.has(id, Component.position)) {
                    if (priorIds.has(id)) return;
                    addEvent(world,id,event,{mapId,index,kind:eventKind(event)});
                }
                reconcile(id,Component.position,{mapId,x:event.x,y:event.y},observeOnly);
                world.set(id,Component.event,{event,index});
                reconcile(id,Component.interaction,interactionData(event),observeOnly);
                world.set(id,Component.category,{kind:eventKind(event)});
                for (const [type,value] of [
                    [Component.sprite,event.sprite ? {id:event.sprite} : undefined],
                    [Component.dialogue,event.nodes],
                    [Component.wander,event.wander],
                ]) {
                    reconcile(id,type,value,observeOnly);
                }
            });
        }
        for (const id of world.query()) {
            if (!retained.has(id) && priorIds.has(id)) {
                world.destroy(id);
                previous.delete(id);
            }
        }
        return world;
    }

    function replaceMap(project,mapId,map) {
        return restore(applyMapVersion(snapshot(project),mapId,map));
    }

    function restore(native) {
        const project = decodeProject(native);
        previous.clear();
        for (const id of [...world.query()]) {
            world.destroy(id);
        }
        if (nativeOnly) {
            const records = native.version === 2 ? native.entities : encodeProject(project).entities;
            for (const {id} of records) world.create(id);
            for (const map of Object.values(project.world.maps)) {
                for (const event of map.events) {
                    world.set(event.entityId,Component.category,{kind:eventKind(event)});
                }
            }
            native = {...native,entities:records};
        } else {
            sync(project);
        }
        for (const {id,components} of native.entities ?? []) {
            for (const [type,value] of Object.entries(components)) {
                if (type === Component.event) {
                    const {pass,when,to,...metadata} = value;
                    if (!Object.hasOwn(components,Component.metadata)) {
                        world.set(id,Component.metadata,structuredClone(metadata));
                    }
                    if (!Object.hasOwn(components,Component.interaction)) {
                        world.set(id,Component.interaction,interactionData(value));
                    }
                    continue;
                }
                const restored = structuredClone(value);
                if (id === 'player' && type === 'health') {
                    restored.hp = restored.maxHp;
                }
                world.set(id,type,restored);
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
        if (nativeOnly) {
            for (const map of Object.values(project.world.maps)) {
                map.events.forEach(event=>{
                    if (!world.has(event.entityId,Component.category)) {
                        world.set(event.entityId,Component.category,{kind:eventKind(event)});
                    }
                });
            }
            return project;
        }
        sync(project,true);
        const liveIds = new Set(world.query());
        for (const id of previous.keys()) {
            if (!liveIds.has(id)) {
                previous.delete(id);
            }
        }
        return project;
    }

    function snapshot(project) {
        if (!nativeOnly) {
            sync(project);
        }
        return encodeAuthoringWorld(project,world);
    }

    return {world,sync,restore,snapshot,projectViews,replaceMap};
}
