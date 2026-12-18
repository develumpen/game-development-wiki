import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
export function enemyEditor({parent,record,project,commit}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const identity=group(parent,'Identity');
        control(identity,'Display name',value.name,next=>set('name',next));
        const combat=group(parent,'Combat');
        number(combat,'Maximum health',value.hp,next=>set('hp',next),1);
        number(combat,'Attack damage',value.attack,next=>set('attack',next));
}
