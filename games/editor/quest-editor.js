import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
export function questEditor({parent,record,project,commit}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);

        const journal=group(parent,'Quest journal');
        control(journal,'Quest title',value,next=>commit(()=>record.assign(next)));
        const hints=project.scenario.questHints||{};
        const label=el('label',journal,undefined,'resource-control');
        el('span',label,'Journal hint');
        const area=el('textarea',label);area.rows=3;area.value=hints[record.id]||'';
        area.onchange=()=>commit(()=>{project.scenario.questHints||={};project.scenario.questHints[record.id]=area.value;});
}
