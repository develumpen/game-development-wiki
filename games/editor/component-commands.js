import {Component} from '../engine/scene-ecs.js';

const adapters = {
    [Component.sprite]: {field:'sprite', encode:value=>value.id},
    [Component.wander]: {field:'wander', encode:value=>structuredClone(value)},
    [Component.dialogue]: {field:'nodes', encode:value=>structuredClone(value)},
};

export function componentCommands(world, id, {projectLegacy=true}={}) {
    function event() {
        const record = world.get(id,Component.event);
        if (!record) {
            throw Error('Unknown authored entity');
        }
        return record.event;
    }
    return {
        occupied(mapId,x,y) {
            return [...world.query(Component.position)].some(other=>{
                const position=world.get(other,Component.position);
                return other!==id && (position.mapId??position.map)===mapId && position.x===x && position.y===y;
            });
        },
        has:type=>world.has(id,type),
        get:type=>world.get(id,type),
        set(type,value) {
            const adapter = adapters[type];
            if (!adapter) {
                throw Error('Unsupported editable component');
            }
            world.set(id,type,structuredClone(value));
            if (projectLegacy) event()[adapter.field] = adapter.encode(value);
        },
        remove(type) {
            const adapter = adapters[type];
            if (!adapter) {
                throw Error('Required or unsupported component');
            }
            const target = projectLegacy ? event() : null;
            const kind = world.get(id,Component.category).kind;
            world.set(id,Component.metadata,{...world.get(id,Component.metadata),kind});
            if (projectLegacy) target.kind ||= kind;
            world.remove(id,type);
            if (projectLegacy) delete target[adapter.field];
        },
        move(x,y) {
            const position = world.get(id,Component.position);
            world.set(id,Component.position,{...position,x,y});
            if (projectLegacy) Object.assign(event(),{x,y});
        }
    };
}
