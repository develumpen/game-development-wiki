import {Component,interactionOf} from './scene-ecs.js';

export function positionOf(world, entity) {
    return world.get(entity, 'motion') || world.get(entity, Component.position);
}

export function occupiedCells(world, active, excluded = null) {
    const obstacles = new Set();
    for (const id of world.query(Component.position, Component.event)) {
        if (id === excluded || !active.has(id) || interactionOf(world,id).pass) {
            continue;
        }
        const p = positionOf(world, id);
        obstacles.add(Math.round(p.x) + ':' + Math.round(p.y));
    }
    return obstacles;
}

export function canOccupy(world, {map, solid, active, entity, x, y, radius = 0.28}) {
    const obstacles = occupiedCells(world, active, entity);
    for (const ox of [-radius, radius]) {
        for (const oy of [-radius, radius]) {
            const tx = Math.floor(x + ox + 0.5);
            const ty = Math.floor(y + oy + 0.5);
            const tile = map.tiles[ty]?.[tx];
            if (!tile || (map.layers?.collision?.[ty]?.[tx] ?? solid.includes(tile)) ||
                obstacles.has(tx + ':' + ty)) return false;
        }
    }
    return true;
}

export function moveEntity(world, entity, dx, dy, canMove) {
    const p = world.get(entity, Component.position);
    if (canMove(p.x + dx, p.y)) p.x += dx;
    if (canMove(p.x, p.y + dy)) p.y += dy;
}
