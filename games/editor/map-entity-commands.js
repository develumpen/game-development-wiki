import {newEntityId} from '../engine/entity-ids.js';
import {addEvent,Component,eventView} from '../engine/scene-ecs.js';
import {eventKind} from './event-kind.js';

export function mapEntityCommands(project,map,world,{projectLegacy=true}={}) {
    const mapId = Object.keys(project.world.maps).find(id=>project.world.maps[id]===map);
    function at(x,y) {
        return [...world.query(Component.position)].filter(id=>{
            const position = world.get(id,Component.position);
            return position.mapId === mapId && position.x === x && position.y === y;
        });
    }
    function duplicate(id,position) {
        const source = projectLegacy ? world.get(id,Component.event)?.event : eventView(world,id);
        if (!source) throw Error('Unknown map entity');
        const target = position ?? world.get(id,Component.position);
        const copy = create({...source,x:target.x,y:target.y});
        for (const type of world.componentTypes(id)) {
            if (type !== Component.event && type !== Component.position) {
                world.set(copy.entityId,type,structuredClone(world.get(id,type)));
            }
        }
        world.set(copy.entityId,Component.position,{...structuredClone(world.get(id,Component.position)),mapId,x:target.x,y:target.y});
        return copy;
    }
    function create(template) {
        const event = {...structuredClone(template),entityId:newEntityId()};
        addEvent(world,event.entityId,event,{mapId,index:projectLegacy?map.events.length:0,kind:eventKind(event),retainSource:projectLegacy});
        if (projectLegacy) map.events.push(event);
        return event;
    }
    function remove(event) {
        const id = typeof event === 'string' ? event : event.entityId;
        if (world.get(id,Component.position)?.mapId !== mapId) {
            throw Error('Unknown map entity');
        }
        if (!projectLegacy) {
            world.destroy(id);
            return;
        }
        const index = map.events.findIndex(entry=>entry.entityId===id);
        if (index < 0) {
            throw Error('Unknown map entity');
        }
        world.destroy(id);
        map.events.splice(index,1);
        map.events.forEach((entry,index)=>{
            const source = world.get(entry.entityId,Component.event);
            if (source) source.index = index;
        });
    }
    function spawn(x,y) {
        const position = {map:mapId,x,y};
        world.set('player',Component.position,position);
        if (projectLegacy) project.scenario.spawn = {...position};
    }
    return {create,remove,spawn,at,duplicate};
}
