import {World} from './ecs.js';

// Explicit component selection keeps transient runtime references out of saves.
export function serializeWorld(world, {identify = id => id, types} = {}) {
    const seen = new Set();
    return [...world.query()].map(entity => {
        const id = identify(entity);
        if (typeof id !== 'string' || !id || seen.has(id)) {
            throw Error('Entity IDs must be unique nonempty strings');
        }
        seen.add(id);
        const components = Object.fromEntries(world.componentTypes(entity)
            .filter(type => !types || types.includes(type))
            .map(type => [type, structuredClone(world.get(entity, type))]));
        return {id, components};
    });
}

export function deserializeWorld(records) {
    if (!Array.isArray(records)) throw Error('Expected entity records');
    const world = new World();
    for (const {id, components} of records) {
        if (typeof id !== 'string' || !id || !components ||
            typeof components !== 'object' || Array.isArray(components)) {
            throw Error('Invalid entity record');
        }
        world.create(id);
        for (const [type, data] of Object.entries(components)) {
            world.set(id, type, structuredClone(data));
        }
    }
    return world;
}
