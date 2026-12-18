import {Component} from '../engine/scene-ecs.js';

const adapters = {
    [Component.sprite]: {field:'sprite', encode:value=>value.id},
    [Component.wander]: {field:'wander', encode:value=>structuredClone(value)},
    [Component.dialogue]: {field:'nodes', encode:value=>structuredClone(value)},
};

export function componentCommands(world, id) {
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
            const target = event();
            const encoded = adapter.encode(value);
            world.set(id,type,structuredClone(value));
            target[adapter.field] = encoded;
        },
        remove(type) {
            const adapter = adapters[type];
            if (!adapter) {
                throw Error('Required or unsupported component');
            }
            const target = event();
            target.kind ||= world.get(id,Component.category).kind;
            world.remove(id,type);
            delete target[adapter.field];
        },
        move(x,y) {
            const target = event();
            const position = world.get(id,Component.position);
            world.set(id,Component.position,{...position,x,y});
            Object.assign(target,{x,y});
        }
    };
}
