import {ensureEntityIds} from './entity-ids.js';
import {World} from './ecs.js';
export const Component = Object.freeze({
    position:'position', sprite:'sprite', event:'event', category:'category',
    dialogue:'dialogue', wander:'wander', player:'player', interaction:'interaction', metadata:'metadata'
});
export function addEvent(world,id,event,{mapId,index,kind,motion,retainSource=true}={}) {
    world.create(id);
    world.set(id,Component.position,{x:motion?.x??event.x,y:motion?.y??event.y,mapId});
    if (retainSource) {
        world.set(id,Component.event,{event,index});
    }
    const {entityId,x,y,sprite,nodes,wander,pass,when,to,...metadata} = event;
    world.set(id,Component.metadata,structuredClone(metadata));
    world.set(id,Component.interaction,interactionData(event));
    if(event.sprite) world.set(id,Component.sprite,{id:event.sprite});
    if(kind) world.set(id,Component.category,{kind});
    if(event.nodes) world.set(id,Component.dialogue,structuredClone(event.nodes));
    if(event.wander) world.set(id,Component.wander,structuredClone(event.wander));
    return id;
}
export function runtimeScene(events,motion,player,sprite) {
    const world=new World();
    for(const event of events) addEvent(world,event,event,{motion:motion.get(event)});
    const id=world.create();
    world.set(id,Component.position,{x:player.x,y:player.y});
    world.set(id,Component.sprite,{id:sprite});
    world.set(id,Component.player,{});
    return world;
}
export function authoringScene(maps,classify) {
    ensureEntityIds(maps);
    const world=new World();
    for(const [mapId,map] of Object.entries(maps)) {
        map.events.forEach((event,index)=>addEvent(world,event.entityId||mapId+':'+index,event,{mapId,index,kind:classify(event)}));
    }
    return world;
}

export function interactionData(event) {
    return {pass:!!event.pass,when:structuredClone(event.when),to:structuredClone(event.to)};
}

// Compatibility for worlds constructed by older callers.
export function interactionOf(world,id) {
    return world.get(id,Component.interaction) ??
        interactionData(world.get(id,Component.event).event);
}

export function* interactionEntities(world) {
    for (const id of world.query(Component.position)) {
        if (world.has(id,Component.interaction) || world.has(id,Component.event)) {
            yield id;
        }
    }
}

export function initializeRuntimeEntities(world, records) {
    const excluded = new Set([Component.event,Component.player]);
    for (const {id,components} of records) {
        if (id === 'player') {
            continue;
        }
        world.create(id);
        for (const [type,value] of Object.entries(components)) {
            if (!excluded.has(type)) {
                world.set(id,type,structuredClone(value));
            }
        }
        if (!world.has(id,Component.metadata)) {
            world.set(id,Component.metadata,structuredClone(components.event ?? {}));
        }
        if (!world.has(id,Component.interaction)) {
            world.set(id,Component.interaction,interactionData(components.event ?? {}));
        }
    }
}

export function eventView(world,id) {
    const position = world.get(id,Component.position);
    if (!position || !world.has(id,Component.interaction)) {
        return undefined;
    }
    const {x,y} = position;
    const event = {...world.get(id,Component.metadata),...world.get(id,Component.interaction),entityId:id,x,y};
    for (const [type,field] of [[Component.sprite,'sprite'],[Component.dialogue,'nodes'],[Component.wander,'wander']]) {
        const value = world.get(id,type);
        if (value !== undefined) {
            event[field] = type === Component.sprite ? value.id : value;
        }
    }
    return structuredClone(event);
}
