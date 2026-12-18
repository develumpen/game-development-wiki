import {World} from './ecs.js';
import {serializeWorld,deserializeWorld} from './ecs-serialization.js';
import {ensureEntityIds} from './entity-ids.js';

export function encodeProject(project) {
    const result = structuredClone(project);
    ensureEntityIds(result.world.maps);
    const world = new World();
    const scenario = result.scenario;
    const player = world.create('player');
    world.set(player,'player',{});
    world.set(player,'position',scenario.spawn);
    world.set(player,'health',{maxHp:scenario.hp});
    world.set(player,'attack',{power:scenario.attack});
    world.set(player,'locomotion',{speed:scenario.moveSpeed});
    world.set(player,'inventory',{bag:scenario.bag});
    for (const key of ['spawn','hp','attack','moveSpeed','bag']) {
        delete scenario[key];
    }
    for (const [mapId,map] of Object.entries(result.world.maps)) {
        for (const event of map.events) {
            const {entityId,x,y,sprite,nodes,wander,...metadata} = event;
            world.create(entityId);
            world.set(entityId,'position',{mapId,x,y});
            world.set(entityId,'event',metadata);
            if (sprite !== undefined) world.set(entityId,'sprite',{id:sprite});
            if (nodes !== undefined) world.set(entityId,'dialogue',nodes);
            if (wander !== undefined) world.set(entityId,'wander',wander);
        }
        delete map.events;
    }
    result.version = 2;
    result.entities = serializeWorld(world);
    return result;
}

export function decodeProject(project) {
    if (project?.version !== 2) {
        return project;
    }
    const result = structuredClone(project);
    const world = deserializeWorld(result.entities);
    const required = (id,type) => {
        if (!world.has(id,type)) throw Error('Missing component: '+type);
        return world.get(id,type);
    };
    required('player','player');
    Object.assign(result.scenario,{
        spawn:required('player','position'),
        hp:required('player','health').maxHp,
        attack:required('player','attack').power,
        moveSpeed:required('player','locomotion').speed,
        bag:required('player','inventory').bag
    });
    for (const map of Object.values(result.world.maps)) {
        map.events = [];
    }
    for (const id of world.query()) {
        if (id === 'player') continue;
        const {mapId,x,y} = required(id,'position');
        if (!Object.hasOwn(result.world.maps,mapId)) {
            throw Error('Unknown entity map: '+mapId);
        }
        const event = {...required(id,'event'),entityId:id,x,y};
        if (world.has(id,'sprite')) event.sprite = world.get(id,'sprite').id;
        if (world.has(id,'dialogue')) event.nodes = world.get(id,'dialogue');
        if (world.has(id,'wander')) event.wander = world.get(id,'wander');
        result.world.maps[mapId].events.push(event);
    }
    delete result.entities;
    result.version = 1;
    return result;
}
