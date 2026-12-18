import {createElement as el,createButton as button} from './ui.js';
import {blockedTile} from '../engine/world.js';
function group(parent,title,description) {
    const section=el('section',parent,undefined,'resource-form-group');
    el('h4',section,title);
    if(description) el('p',section,description,'map-muted');
    return section;
}
function control(parent,label,value,save,{type='text',min,max,step,options}={}) {
    const row=el('label',parent,undefined,'resource-control');
    el('span',row,label);
    const input=el(options?'select':'input',row);
    if(options) for(const [id,name] of options) el('option',input,name).value=id;
    else {
        input.type=type;
        if(min!==undefined) input.min=min;
        if(max!==undefined) input.max=max;
        if(step!==undefined) input.step=step;
        input.required=type!=='checkbox';
    }
    if(type==='checkbox') input.checked=Boolean(value);
    else input.value=value??'';
    input.onchange=()=>{
        input.setCustomValidity('');
        if(!input.checkValidity()){input.reportValidity();return;}
        const next=type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value.trim();
        if(type==='text'&&!options&&!next){input.setCustomValidity('Enter a value');input.reportValidity();return;}
        save(next);
    };
    return input;
}
const number=(parent,label,value,save,min=0,step=1)=>control(parent,label,value,save,{type:'number',min,step});
export function resourceEditor({parent,record,kind,project,commit,inspect,json}) {
    const value=record.value;
    const set=(key,next)=>commit(()=>value[key]=next);
    if(kind==='Items'){
        const identity=group(parent,'Identity');
        control(identity,'Display name',value.name,next=>set('name',next));
        const effect=group(parent,'Use effect','Healing is optional. Disable it to make an ordinary inventory item.');
        control(effect,'Restores health',Object.hasOwn(value,'heal'),enabled=>commit(()=>{if(enabled)value.heal=20;else delete value.heal;}),{type:'checkbox'});
        if(Object.hasOwn(value,'heal')) number(effect,'Health restored',value.heal,next=>set('heal',next),1);
    } else if(kind==='Enemies'){
        const identity=group(parent,'Identity');
        control(identity,'Display name',value.name,next=>set('name',next));
        const combat=group(parent,'Combat');
        number(combat,'Maximum health',value.hp,next=>set('hp',next),1);
        number(combat,'Attack damage',value.attack,next=>set('attack',next));
    } else if(kind==='Quests'){
        const journal=group(parent,'Quest journal');
        control(journal,'Quest title',value,next=>commit(()=>record.assign(next)));
        const hints=project.scenario.questHints||{};
        const label=el('label',journal,undefined,'resource-control');
        el('span',label,'Journal hint');
        const area=el('textarea',label);area.rows=3;area.value=hints[record.id]||'';
        area.onchange=()=>commit(()=>{project.scenario.questHints||={};project.scenario.questHints[record.id]=area.value;});
    } else if(kind==='Player & settings'){
        const stats=group(parent,'Player stats');
        number(stats,'Maximum health',value.hp,next=>set('hp',next),1);
        number(stats,'Attack damage',value.attack,next=>set('attack',next),1);
        number(stats,'Movement speed',value.moveSpeed,next=>set('moveSpeed',next),0.1,0.1);
        const inventory=group(parent,'Starting inventory','Set quantities to zero to remove items from the starting bag.');
        for(const [id,item] of Object.entries(value.items)) number(inventory,item.name,value.bag[id]||0,next=>commit(()=>{if(next)value.bag[id]=next;else delete value.bag[id];}));
    } else if(kind==='Characters'){
        const appearance=group(parent,'Appearance');
        control(appearance,'Sprite',value.sprite,next=>set('sprite',next),{options:[...new Set([value.sprite,...Object.keys(project.presentation.animations||{})])].map(id=>[id,id])});
        const movement=group(parent,'Movement');
        control(movement,'Wanders',Boolean(value.wander),enabled=>commit(()=>{if(enabled)value.wander={radius:1,speed:1};else delete value.wander;}),{type:'checkbox'});
        if(value.wander){
            number(movement,'Wander radius',value.wander.radius,next=>commit(()=>value.wander.radius=next));
            number(movement,'Movement speed',value.wander.speed,next=>commit(()=>value.wander.speed=next),0.1,0.1);
        }
        const dialogue=group(parent,'Dialogue');
        for(const [index,node] of (value.nodes||[]).entries()){
            const panel=el('section',dialogue,undefined,'resource-form-group');
            el('strong',panel,'Dialogue '+(index+1));
            const area=el('textarea',panel);area.rows=4;area.value=(node.lines||[]).join('\n');area.setAttribute('aria-label','Dialogue lines '+(index+1));
            area.onchange=()=>commit(()=>node.lines=area.value.split('\n'));
            button(panel,'Delete dialogue',()=>{if(confirm('Delete this dialogue and its effects?'))commit(()=>value.nodes.splice(index,1));});
        }
        button(dialogue,'Add dialogue',()=>commit(()=>{value.nodes||=[];value.nodes.push({lines:['Hello.'],effects:[]});}));
    } else {
        inspect(parent,value);
    }
    json(parent,value,record.assign);
}
