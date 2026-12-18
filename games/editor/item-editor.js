import {itemSpritePicker} from './item-sprite-picker.js';
import {group,control,number} from './resource-controls.js';
export function itemEditor({parent,record,project,commit,preview,base}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const identity=group(parent,'Identity');
        control(identity,'Display name',value.name,next=>set('name',next));
    itemSpritePicker({parent,item:value,project,commit,preview,base});
        const effect=group(parent,'Use effect','Healing is optional. Disable it to make an ordinary inventory item.');
        control(effect,'Restores health',Object.hasOwn(value,'heal'),enabled=>commit(()=>{if(enabled)value.heal=20;else delete value.heal;}),{type:'checkbox'});
        if(Object.hasOwn(value,'heal')) number(effect,'Health restored',value.heal,next=>set('heal',next),1);
}
