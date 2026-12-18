import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
import {dialogueEditor} from './dialogue-editor.js';
export function characterEditor({parent,record,project,commit}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const appearance=group(parent,'Appearance');
        control(appearance,'Sprite',value.sprite,next=>set('sprite',next),{options:[...new Set([value.sprite,...Object.keys(project.presentation.animations||{})])].map(id=>[id,id])});
        const movement=group(parent,'Movement');
        control(movement,'Wanders',Boolean(value.wander),enabled=>commit(()=>{if(enabled)value.wander={radius:1,speed:1};else delete value.wander;}),{type:'checkbox'});
        if(value.wander){
            number(movement,'Wander radius',value.wander.radius,next=>commit(()=>value.wander.radius=next));
            number(movement,'Movement speed',value.wander.speed,next=>commit(()=>value.wander.speed=next),0.1,0.1);
        }
        dialogueEditor({parent,value,project,commit});
}
