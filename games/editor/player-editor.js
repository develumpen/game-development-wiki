import {inventoryEditor} from './inventory-editor.js';
import {group,control,number} from './resource-controls.js';
export function playerEditor({parent,record,project,commit,preview}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const stats=group(parent,'Player stats');
        number(stats,'Maximum health',value.hp,next=>set('hp',next),1);
        number(stats,'Attack damage',value.attack,next=>set('attack',next),1);
        number(stats,'Movement speed',value.moveSpeed,next=>set('moveSpeed',next),0.1,0.1);
    inventoryEditor({parent,scenario:value,commit,preview});
}
