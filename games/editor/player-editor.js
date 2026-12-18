import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
export function playerEditor({parent,record,project,commit}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const stats=group(parent,'Player stats');
        number(stats,'Maximum health',value.hp,next=>set('hp',next),1);
        number(stats,'Attack damage',value.attack,next=>set('attack',next),1);
        number(stats,'Movement speed',value.moveSpeed,next=>set('moveSpeed',next),0.1,0.1);
        const inventory=group(parent,'Starting inventory','Set quantities to zero to remove items from the starting bag.');
        for(const [id,item] of Object.entries(value.items)) number(inventory,item.name,value.bag[id]||0,next=>commit(()=>{if(next)value.bag[id]=next;else delete value.bag[id];}));
}
