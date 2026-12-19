import {Component} from '../engine/scene-ecs.js';

const editable = new Set([Component.sprite,Component.wander,Component.dialogue]);

export function componentCommands(world, id) {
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
            if (!editable.has(type)) {
                throw Error('Unsupported editable component');
            }
            world.set(id,type,structuredClone(value));

        },
        remove(type) {
            if (!editable.has(type)) {
                throw Error('Required or unsupported component');
            }
            const kind = world.get(id,Component.category).kind;
            world.set(id,Component.metadata,{...world.get(id,Component.metadata),kind});

            world.remove(id,type);

        },
        move(x,y) {
            const position = world.get(id,Component.position);
            world.set(id,Component.position,{...position,x,y});

        }
    };
}
