import {writeCell} from './map-model.js';
export function protectedPositions(project,mapId,world) {
    const cells = new Set();
    const add = (x,y) => cells.add(x+','+y);
    if (world) {
        const spawn = world.get('player','position');
        if (spawn?.map === mapId) add(spawn.x,spawn.y);
        for (const id of world.query('position','interaction')) {
            const position = world.get(id,'position');
            const interaction = world.get(id,'interaction');
            if (position.mapId === mapId && interaction.pass) add(position.x,position.y);
            if (interaction.to?.map === mapId) add(interaction.to.x,interaction.to.y);
        }
        return cells;
    }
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
