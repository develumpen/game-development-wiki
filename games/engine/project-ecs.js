import {World} from './ecs.js';
import {serializeWorld,deserializeWorld} from './ecs-serialization.js';
import {ensureEntityIds} from './entity-ids.js';

export function encodeProject(project, authoringWorld) {
    const result = structuredClone(project);
    ensureEntityIds(result.world.maps);
    const world = new World();
    const authored = authoringWorld;
    const scenario = result.scenario;
    const player = world.create('player');
    world.set(player,'player',{});
    world.set(player,'position',authored?.get(player,'position') ?? scenario.spawn);
    world.set(player,'health',{maxHp:authored?.get(player,'health')?.maxHp ?? scenario.hp});
    world.set(player,'attack',{power:authored?.get(player,'attack')?.power ?? scenario.attack});
    world.set(player,'locomotion',{speed:authored?.get(player,'locomotion')?.speed ?? scenario.moveSpeed});
    world.set(player,'inventory',{bag:authored?.get(player,'inventory')?.bag ?? scenario.bag});
    for (const key of ['spawn','hp','attack','moveSpeed','bag']) {
        delete scenario[key];
    }
    for (const [mapId,map] of Object.entries(result.world.maps)) {
        for (const event of map.events) {
            const {entityId,x,y,sprite,nodes,wander,...metadata} = event;
            world.create(entityId);
            world.set(entityId,'position',authored?.get(entityId,'position') ?? {mapId,x,y});
            const {pass,when,to,...otherMetadata} = metadata;
            const interaction = authored?.get(entityId,'interaction') ?? {pass,when,to};
            // Preserve absent fields for legacy round trips.
            world.set(entityId,'event',otherMetadata);
            world.set(entityId,'interaction',Object.fromEntries(
                Object.entries(interaction).filter(([key,value])=>value !== undefined &&
                    (key !== 'pass' || value || Object.hasOwn(metadata,'pass')))
            ));
            for (const [type,value] of [['sprite',sprite === undefined ? undefined : {id:sprite}],['dialogue',nodes],['wander',wander]]) {
                const component = authored ? authored.get(entityId,type) : value;
                if (component !== undefined) {
                    world.set(entityId,type,component);
                }
            }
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
        const event = {...(world.get(id,'metadata') ?? world.get(id,'event') ?? {}),...world.get(id,'interaction'),entityId:id,x,y};
        if (world.has(id,'sprite')) event.sprite = world.get(id,'sprite').id;
        if (world.has(id,'dialogue')) event.nodes = world.get(id,'dialogue');
        if (world.has(id,'wander')) event.wander = world.get(id,'wander');
        result.world.maps[mapId].events.push(event);
    }
    delete result.entities;
    result.version = 1;
    return result;
}

 // Serialize the authoring world itself; map event arrays are only compatibility views.
export function encodeAuthoringWorld(project,world) {
    const result = structuredClone(project);
    for (const key of ['spawn','hp','attack','moveSpeed','bag']) {
        delete result.scenario[key];
    }
    for (const map of Object.values(result.world.maps)) {
        delete map.events;
    }
    result.version = 2;
    result.entities = serializeWorld(world,{
        types:undefined
    }).map(({id,components})=>{
        const source = components.event?.event;
        delete components.category;
        if (id !== 'player') {
            const {entityId,x,y,sprite,nodes,wander,pass,when,to,...metadata} = source ?? {};
            components.event = components.metadata ?? metadata;
            if (components.interaction?.pass === false && !source) {
                delete components.interaction.pass;
            }
            delete components.metadata;
            if (components.interaction) {
                components.interaction = Object.fromEntries(Object.entries(components.interaction)
                    .filter(([key,value])=>value !== undefined &&
                        (key !== 'pass' || value || Object.hasOwn(source ?? {},'pass'))));
            }
        } else {
            delete components.event;
            if (components.health) {
                delete components.health.hp;
            }
        }
        return {id,components};
    });
    return result;
}
