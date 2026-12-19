import {writeCell} from './map-model.js';
export function protectedPositions(project,mapId,world) {
    const cells = new Set();
    const add = (x,y) => cells.add(x+','+y);
    const spawn = world.get('player', 'position');
    if (spawn.map === mapId) {
        add(spawn.x, spawn.y);
    }
    for (const id of world.query('position', 'interaction')) {
        const position = world.get(id, 'position');
        const { pass, to } = world.get(id, 'interaction');
        if (position.mapId === mapId && pass) {
            add(position.x, position.y);
        }
        if (to?.map === mapId) {
            add(to.x, to.y);
        }
    }
    return cells;
}

export function canMoveCollision(map,tileset,source,target,protectedCells,isBlocked) {
    return Boolean(source && target && map.tiles[source[1]]?.[source[0]] &&
        map.tiles[target[1]]?.[target[0]] &&
        isBlocked(map,tileset,...source) && !isBlocked(map,tileset,...target) &&
        !protectedCells.has(target.join(',')));
}
export function moveCollision(map,source,target) {
    writeCell(map,'collision',...source,false);
    writeCell(map,'collision',...target,true);
}
