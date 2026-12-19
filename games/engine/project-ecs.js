import { serializeWorld } from './ecs-serialization.js';

// Terrain and project settings live outside the world. Entity membership and
// component values come exclusively from the current editing session.
export function encodeAuthoringWorld(project, world) {
    const entities = serializeWorld(world);
    for (const { id, components } of entities) {
        if (id === 'player' && components.health) {
            delete components.health.hp;
        }
    }
    return { ...structuredClone(project), version: 2, entities };
}
