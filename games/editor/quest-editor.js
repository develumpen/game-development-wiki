import {createElement as el,createButton as button} from './ui.js';
import {group,control,multiline} from './resource-controls.js';
import {normalizeHints} from '../engine/quest-hints.js?v=quest-hints-2';

export function questEditor({parent,record,project,commit}) {
    const journal=group(parent,'Quest journal');
    control(journal,'Quest title',record.value,next=>commit(()=>record.assign(next)));
    const hints=normalizeHints(project.scenario.questHints?.[record.id]);
    const panel=group(parent,'Journal hints','The first matching hint is shown in the game. Put unconditional hints last.');
    function update(action) {
        commit(()=>{
            const next=structuredClone(hints);
            action(next);
            project.scenario.questHints||={};
            project.scenario.questHints[record.id]=next;
        });
    }
    hints.forEach((hint,index)=>{
        const card=group(panel,'Hint '+(index+1));
        multiline(card,'Hint text',hint.text,text=>update(next=>next[index].text=text));
        for(const [key,label] of [['flag','Required flag'],['not','Excluded flag'],['item','Required item']]){
            const row=el('label',card,undefined,'resource-control');
            el('span',row,label);
            const input=el('input',row);
            input.value=hint.when?.[key]||'';
            input.placeholder='None';
            input.onchange=()=>update(next=>{
                const condition=next[index].when||={};
                if(input.value.trim())condition[key]=input.value.trim();
                else delete condition[key];
                if(!Object.keys(condition).length)delete next[index].when;
            });
        }
        if(index>0)button(card,'Move earlier',()=>update(next=>{[next[index-1],next[index]]=[next[index],next[index-1]];}));
        button(card,'Remove hint',()=>update(next=>next.splice(index,1)));
    });
    button(panel,'Add hint',()=>update(next=>next.push({text:'New hint'})));
}
