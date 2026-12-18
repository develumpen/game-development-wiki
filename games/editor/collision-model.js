import {writeCell} from './map-model.js';
export function protectedPositions(project,mapId) {
    const cells = new Set();
    const add = (x,y) => cells.add(x+','+y);
    const spawn = project.scenario.spawn;
    if (spawn?.map === mapId) add(spawn.x,spawn.y);
    for (const [id,map] of Object.entries(project.world.maps)) {
        for (const event of map.events) {
            if (id === mapId && event.pass) add(event.x,event.y);
            if (event.to?.map === mapId) add(event.to.x,event.to.y);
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
