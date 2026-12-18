import {blockedTile} from '../engine/world.js';
import {mapEntityCommands} from './map-entity-commands.js';

export function characterCommands(project,commit,selection,kind,world,{projectLegacy=true}={}) {
    const maps = project.world.maps;
    function place(template,sourceId) {
        const spawn = world.get('player','position');
        for (const [id,map] of Object.entries(maps)) {
            const occupied = new Set();
            for (const entity of world.query('position')) {
                const position = world.get(entity,'position');
                if (position.mapId === id) {
                    occupied.add(position.x+':'+position.y);
                }
            }
            for (let y=0;y<map.tiles.length;y++) {
                for (let x=0;x<map.tiles[y].length;x++) {
                    if (blockedTile(map,project.tilesets,x,y) ||
                        occupied.has(x+':'+y) ||
                        (spawn.map===id && spawn.x===x && spawn.y===y)) {
                        continue;
                    }
                    commit(()=>{
                        const commands = mapEntityCommands(project,map,world,{projectLegacy});
                        const event = sourceId ? commands.duplicate(sourceId,{x,y}) : commands.create({...template,x,y});
                        selection.id = event.entityId;
                        selection.query = '';
                    });
                    return;
                }
            }
        }
        throw Error('No free walkable cell available');
    }
    return {
        create() {
            place({kind,sprite:kind==='object'?'Chest':'npc',nodes:[{lines:['Hello.'],effects:[],when:{}}]});
        },
        duplicate(record) {
            place(record.value,record.id ?? record.value.entityId);
        },
        remove(record) {
            const position = world.get(record.value.entityId,'position');
            const map = maps[position?.mapId];
            if (!map) {
                throw Error('Unknown map entity');
            }
            commit(()=>mapEntityCommands(project,map,world,{projectLegacy}).remove(record.value));
        }
    };
}
