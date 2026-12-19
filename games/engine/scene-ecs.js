export const Component = Object.freeze({
    position:'position', sprite:'sprite', category:'category',
    dialogue:'dialogue', wander:'wander', player:'player', interaction:'interaction', metadata:'metadata'
});
export function addEvent(world,id,event,{mapId,kind}={}) {
    world.create(id);
    world.set(id, Component.position, { x: event.x, y: event.y, mapId });
    const {entityId,x,y,sprite,nodes,wander,pass,when,to,...metadata} = event;
    world.set(id,Component.metadata,structuredClone(metadata));
    world.set(id,Component.interaction,interactionData(event));
    if(event.sprite) world.set(id,Component.sprite,{id:event.sprite});
    if(kind) world.set(id,Component.category,{kind});
    if(event.nodes) world.set(id,Component.dialogue,structuredClone(event.nodes));
    if(event.wander) world.set(id,Component.wander,structuredClone(event.wander));
    return id;
}
export function interactionData(event) {
    return {pass:!!event.pass,when:structuredClone(event.when),to:structuredClone(event.to)};
}

export function interactionOf(world,id) {
    return world.get(id,Component.interaction);
}

export function* interactionEntities(world) {
    yield* world.query(Component.position,Component.interaction);
}

export function initializeRuntimeEntities(world, records) {
    const excluded = new Set(['event', Component.player]);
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
            world.set(id,Component.metadata,{});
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
