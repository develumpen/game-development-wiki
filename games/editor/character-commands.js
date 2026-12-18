import {newEntityId} from '../engine/entity-ids.js';
import {blockedTile} from '../engine/world.js';
export function characterCommands(project,commit,selection,kind='character'){
    const maps=project.world.maps;
    function place(template){
        for(const [id,map] of Object.entries(maps)){
            for(let y=0;y<map.tiles.length;y++)for(let x=0;x<map.tiles[y].length;x++){
                const spawn=project.scenario.spawn;
                if(blockedTile(map,project.tilesets,x,y)||map.events.some(e=>e.x===x&&e.y===y)||(spawn.map===id&&spawn.x===x&&spawn.y===y))continue;
                const event={...structuredClone(template),entityId:newEntityId(),x,y};
                selection.id=event.entityId;selection.query='';
                commit(()=>map.events.push(event));return;
            }
        }
        throw Error('No free walkable cell available');
    }
    return {
        create(){place({kind,sprite:kind==='object'?'Chest':'npc',nodes:[{lines:['Hello.'],effects:[],when:{}}]});},
        duplicate(record){place(record.value);},
        remove(record){
            for(const map of Object.values(maps)){
                const index=map.events.indexOf(record.value);
                if(index>=0){commit(()=>map.events.splice(index,1));return;}
            }
        }
    };
}
