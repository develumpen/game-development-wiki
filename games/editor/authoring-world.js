import {encodeProject,decodeProject} from '../engine/project-ecs.js';
import {World} from '../engine/ecs.js';
import {Component, addEvent, interactionData} from '../engine/scene-ecs.js';
import {ensureEntityIds} from '../engine/entity-ids.js';
import {eventKind} from './event-kind.js';

// Keep one world per editor session; reconcile legacy project edits at render boundaries.
export function createAuthoringWorld() {
    const world = new World();

    function sync(project) {
        const maps = project.world.maps;
        ensureEntityIds(maps);
        const retained = new Set(['player']);
        if (!world.has('player', Component.player)) {
            world.create('player');
            world.set('player', Component.player, {});
        }
        const scenario = project.scenario;
        world.set('player', Component.position, {...scenario.spawn});
        world.set('player', 'health', {hp:scenario.hp,maxHp:scenario.hp});
        world.set('player', 'attack', {power:scenario.attack});
        world.set('player', 'locomotion', {speed:scenario.moveSpeed ?? 4});
        world.set('player', 'inventory', {bag:scenario.bag});
        for (const [mapId,map] of Object.entries(maps)) {
            map.events.forEach((event,index) => {
                const id = event.entityId;
                retained.add(id);
                if (!world.has(id, Component.event)) {
                    addEvent(world,id,event,{mapId,index,kind:eventKind(event)});
                    return;
                }
                world.set(id,Component.position,{mapId,x:event.x,y:event.y});
                world.set(id,Component.event,{event,index});
                world.set(id,Component.interaction,interactionData(event));
                world.set(id,Component.category,{kind:eventKind(event)});
                for (const [type,value] of [
                    [Component.sprite,event.sprite ? {id:event.sprite} : undefined],
                    [Component.dialogue,event.nodes],
                    [Component.wander,event.wander],
                ]) {
                    if (value === undefined) {
                        world.remove(id,type);
                    } else {
                        world.set(id,type,value);
                    }
                }
            });
        }
        for (const id of world.query()) {
            if (!retained.has(id)) {
                world.destroy(id);
            }
        }
        return world;
    }

    function restore(native) {
        const project = decodeProject(native);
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

    function snapshot(project) {
        sync(project);
        const native = encodeProject(project,world);
        for (const {id,components} of native.entities) {
            for (const type of world.componentTypes(id)) {
                if (![Component.event,Component.category].includes(type) && !Object.hasOwn(components,type)) {
                    components[type] = structuredClone(world.get(id,type));
                }
            }
        }
        return native;
    }

    return {world,sync,restore,snapshot};
}
