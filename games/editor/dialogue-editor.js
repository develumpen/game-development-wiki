import {createElement as el,createButton as button} from './ui.js';
import {group,control,number,multiline} from './resource-controls.js';
const options=collection=>Object.entries(collection).map(([id,v])=>[id,v.name||v]);
function conditions(parent,node,project,commit){
    const panel=group(parent,'Available when','All configured conditions must match.');
    const when=node.when||{};
    for(const [key,label] of [['flag','Flag is set'],['not','Flag is not set'],['item','Player owns item']]){
        const active=Object.hasOwn(when,key);
        const choices=key==='item'?options(project.scenario.items):null;
        control(panel,label,active,on=>commit(()=>{node.when||={};if(on)node.when[key]=choices?choices[0]?.[0]||'':'flag';else delete node.when[key];}),{type:'checkbox'});
        if(active)control(panel,label+' value',when[key],v=>commit(()=>when[key]=v),choices?{options:choices}:{});
    }
}
function effects(parent,owner,project,commit){
    const panel=group(parent,'Effects','Actions performed after this dialogue or choice.');
    for(const [index,e] of (owner.effects||[]).entries()){
        const row=group(panel,'Action '+(index+1));
        if(Object.hasOwn(e,'item')){
            control(row,'Inventory item',e.item,v=>commit(()=>e.item=v),{options:options(project.scenario.items)});
            number(row,'Quantity change',e.n,v=>commit(()=>e.n=v),-999);
        }else if(Object.hasOwn(e,'quest')){
            control(row,'Quest',e.quest,v=>commit(()=>e.quest=v),{options:options(project.scenario.quests)});
            control(row,'Status',e.status,v=>commit(()=>e.status=v),{options:[['active','Start quest'],['complete','Complete quest']]});
        }else if(Object.hasOwn(e,'flag'))control(row,'Set flag',e.flag,v=>commit(()=>e.flag=v));
        else if(Object.hasOwn(e,'heal'))number(row,'Restore health',e.heal,v=>commit(()=>e.heal=v),1);
        else el('p',row,'Custom action preserved in advanced JSON.');
        button(row,'Delete action',()=>commit(()=>owner.effects.splice(index,1)));
    }
    const types=[['flag','Set flag'],['heal','Restore health']];
    if(Object.keys(project.scenario.items).length)types.push(['item','Change inventory']);
    if(Object.keys(project.scenario.quests).length)types.push(['quest','Change quest status']);
    const select=el('select',panel);select.setAttribute('aria-label','Action type');
    for(const [id,label] of types)el('option',select,label).value=id;
    button(panel,'Add action',()=>commit(()=>{
        const defaults={flag:{flag:'flag'},heal:{heal:10},item:{item:Object.keys(project.scenario.items)[0],n:1},quest:{quest:Object.keys(project.scenario.quests)[0],status:'active'}};
        owner.effects||=[];owner.effects.push(defaults[select.value]);
    }));
}
export function dialogueEditor({parent,value,project,commit}){
    const panel=group(parent,'Dialogue','Branches are evaluated in order.');
    for(const [index,node] of (value.nodes||[]).entries()){
        const card=el('details',panel,undefined,'resource-form-group');
        el('summary',card,(index+1)+'. '+(node.lines?.[0]||'Empty dialogue'));
        multiline(card,'Speech (one line per row)',(node.lines||[]).join('\n'),v=>commit(()=>node.lines=v.split('\n')));
        conditions(card,node,project,commit);
        effects(card,node,project,commit);
        const choices=group(card,'Player choices');
        for(const [i,choice] of (node.choices||[]).entries()){
            const row=group(choices,'Choice '+(i+1));
            control(row,'Label',choice.label||choice.text||'',v=>commit(()=>choice.label=v));
            effects(row,choice,project,commit);
            button(row,'Delete choice',()=>commit(()=>node.choices.splice(i,1)));
        }
        button(choices,'Add choice',()=>commit(()=>{node.choices||=[];node.choices.push({label:'Continue',effects:[]});}));
        if(index>0)button(card,'Move earlier',()=>commit(()=>{[value.nodes[index-1],value.nodes[index]]=[node,value.nodes[index-1]];}));
        button(card,'Delete dialogue',()=>{if(confirm('Delete this dialogue?'))commit(()=>value.nodes.splice(index,1));});
    }
    button(panel,'Add dialogue',()=>commit(()=>{value.nodes||=[];value.nodes.push({lines:['Hello.'],effects:[],when:{}});}));
}
