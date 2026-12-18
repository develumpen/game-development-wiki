import {interactionOf} from './scene-ecs.js';
import {activeEvents} from './interaction-systems.js';
import {canOccupy, moveEntity} from './collision-system.js';

export function movePlayer(world, {player, map, solid, active, dx, dy, dt}) {
    if (!dx && !dy) {
        return null;
    }
    const position = world.get(player, 'position');
    const locomotion = world.get(player, 'locomotion');
    const length = Math.hypot(dx, dy);
    locomotion.facing = Math.abs(dx) > Math.abs(dy)
        ? [Math.sign(dx), 0]
        : dy ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
    const distance = locomotion.speed * Math.min(Math.max(dt, 0), 0.05);
    moveEntity(world, player, dx / length * distance, dy / length * distance,
        (x, y) => canOccupy(world, {map, solid, active, entity: player, x, y}));
    for (const id of world.query('position', 'event')) {
        if (!active.has(id)) {
            continue;
        }
        const event = interactionOf(world,id);
        const target = world.get(id, 'position');
        if (event.pass && Math.abs(target.x - position.x) < 0.35 &&
            Math.abs(target.y - position.y) < 0.35) {
            return id;
        }
    }
    return null;
}

export function updateMovementSystem(dx, dy, dt) {
    if (this.mode !== 'world' || (!dx && !dy)) {
        return;
    }
    const active = new Set(activeEvents(this.world,this.playerEntity));
    const gate = movePlayer(this.world, {
        player: this.playerEntity, map: this.map(), solid: this.data.solid,
        active, dx, dy, dt,
    });
    if (gate !== null && !this.gateLock) {
        this.interact(this.world.get(gate, 'event').event);
        this.gateLock = true;
    } else if (gate === null) {
        this.gateLock = false;
    }
}
