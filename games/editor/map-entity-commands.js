import {newEntityId} from '../engine/entity-ids.js';
import {addEvent,Component} from '../engine/scene-ecs.js';
import {eventKind} from './event-kind.js';

export function mapEntityCommands(project,map,world) {
    const mapId = Object.keys(project.world.maps).find(id=>project.world.maps[id]===map);
    function at(x,y) {
        return [...world.query(Component.position)].filter(id=>{
            const position = world.get(id,Component.position);
            return position.mapId === mapId && position.x === x && position.y === y;
        });
    }
    function duplicate(id) {
        const source = world.get(id,Component.event)?.event;
        if (!source) throw Error('Unknown map entity');
        const copy = create(source);
        for (const type of world.componentTypes(id)) {
            if (type !== Component.event) {
                world.set(copy.entityId,type,structuredClone(world.get(id,type)));
            }
        }
        return copy;
    }
    function create(template) {
        const event = {...structuredClone(template),entityId:newEntityId()};
        addEvent(world,event.entityId,event,{mapId,index:map.events.length,kind:eventKind(event)});
        map.events.push(event);
        return event;
    }
    function remove(event) {
        const index = map.events.indexOf(event);
        if (index < 0) {
            throw Error('Unknown map entity');
        }
        world.destroy(event.entityId);
        map.events.splice(index,1);
        map.events.forEach((entry,index)=>{
            const source = world.get(entry.entityId,Component.event);
            if (source) source.index = index;
        });
    }
    function spawn(x,y) {
        const position = {map:mapId,x,y};
        world.set('player',Component.position,position);
        project.scenario.spawn = {...position};
    }
    return {create,remove,spawn,at,duplicate};
}
