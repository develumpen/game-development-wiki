import { blockedTile } from '../games/engine/world.js';

export function canOccupy(map, tileset, x, y, radius = 4) {
    const size = tileset.tileSize;
    for (const ox of [-radius, radius]) {
        for (const oy of [-radius, radius]) {
            if (blockedTile(map, tileset, Math.floor((x + ox) / size), Math.floor((y + oy) / size))) {
                return false;
            }
        }
    }
    return true;
}

export function studyMovementSystem(world, {input,dt,map,tileset,width,height,mode,actorVisible}) {
    const player = 'player';
    const viewport = 'camera';
    const size = tileset.tileSize;
    const hero = world.get(player,'position');
    const camera = world.get(viewport,'position');
    const animation = world.get(player,'animation');
    animation.moving = false;
    if (world.get('session','controls').paused) {
        return;
    }
    let dx = Number(input.isDown('right')) - Number(input.isDown('left'));
    let dy = Number(input.isDown('down')) - Number(input.isDown('up'));
    const length = Math.hypot(dx, dy);
    if (!length) {
        return;
    }
    dx /= length;
    dy /= length;
    if (actorVisible) {
        animation.direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') :
            (dy < 0 ? 'back' : 'hero');
        const distance = 64 * dt;
        const nextX = Math.max(4, Math.min(map.tiles[0].length * size - 4, hero.x + dx * distance));
        const nextY = Math.max(4, Math.min(map.tiles.length * size - 4, hero.y + dy * distance));
        const oldX = hero.x;
        const oldY = hero.y;
        // The depth study intentionally permits walking behind props.
        if (mode === 'depth' || canOccupy(map, tileset, nextX, hero.y)) {
            hero.x = nextX;
        }
        if (mode === 'depth' || canOccupy(map, tileset, hero.x, nextY)) {
            hero.y = nextY;
        }
        animation.moving = hero.x !== oldX || hero.y !== oldY;
        animation.walkTime = animation.moving ? animation.walkTime + dt : 0;
    } else if (mode === 'scroll' || mode === 'cache') {
        camera.x += dx * 96 * dt;
        camera.y += dy * 96 * dt;
        camera.x = Math.max(0, Math.min(map.tiles[0].length * size - width, camera.x));
        camera.y = Math.max(0, Math.min(map.tiles.length * size - height, camera.y));
    }
}

