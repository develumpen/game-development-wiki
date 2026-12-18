import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
import {dialogueEditor} from './dialogue-editor.js';
import {blockedTile} from '../engine/world.js';

export const componentEditors=new Map([
    ['sprite',{
        label:'Sprite',create:()=> 'npc',
        render({parent,value,project,commit}){
            const ids=[...new Set([value.sprite,...Object.keys(project.presentation.animations||{})])];
            control(parent,'Animation',value.sprite,next=>commit(()=>value.sprite=next),{options:ids.map(id=>[id,id])});
        }
    }],
    ['wander',{
        label:'Wandering',create:()=>({radius:1,speed:1}),
        render({parent,value,commit}){
            number(parent,'Radius',value.wander.radius,next=>commit(()=>value.wander.radius=next),1);
            number(parent,'Speed',value.wander.speed,next=>commit(()=>value.wander.speed=next),0.1,0.1);
        }
    }],
    ['nodes',{
        label:'Dialogue',create:()=>[{lines:['Hello.'],effects:[]}],
        render:dialogueEditor
    }]
]);

export function componentInspector({parent,record,project,commit}){
    const value=record.value;
    const map=Object.values(project.world.maps).find(m=>m.events.includes(value));
    const position=group(parent,'Position','Required component');
    function move(x,y){
        if(!map||blockedTile(map,project.tilesets,x,y)||map.events.some(e=>e!==value&&e.x===x&&e.y===y)){
            alert('Choose an unoccupied walkable cell.');return;
        }
        const spawn=project.scenario.spawn;
        if(project.world.maps[spawn.map]===map&&spawn.x===x&&spawn.y===y){alert('Cell is reserved for the player.');return;}
        commit(()=>{value.x=x;value.y=y;});
    }
    number(position,'X',value.x,x=>move(x,value.y));
    number(position,'Y',value.y,y=>move(value.x,y));
    for(const [key,definition] of componentEditors){
        if(!Object.hasOwn(value,key))continue;
        const panel=group(parent,definition.label);
        definition.render({parent:panel,value,project,commit});
        button(panel,'Remove component',()=>{
            if(confirm('Remove '+definition.label+'?'))commit(()=>{value.kind ||= record.category || (/^chest$/i.test(value.sprite||'')?'object':value.sprite?'character':'object');delete value[key];});
        });
    }
    const missing=[...componentEditors].filter(([key])=>!Object.hasOwn(value,key));
    if(!missing.length)return;
    const panel=group(parent,'Add component');
    const select=el('select',panel);
    select.setAttribute('aria-label','Component type');
    for(const [key,definition] of missing)el('option',select,definition.label).value=key;
    button(panel,'Add component',()=>commit(()=>value[select.value]=componentEditors.get(select.value).create()));
}
