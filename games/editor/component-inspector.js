import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
import {dialogueEditor} from './dialogue-editor.js';
import {blockedTile} from '../engine/world.js';
import {Component} from '../engine/scene-ecs.js';

export const componentEditors = new Map([
    [Component.sprite,{
        label:'Sprite',create:()=>({id:'npc'}),
        render({parent,data,project,update}){
            const ids = [...new Set([data.id,...Object.keys(project.presentation.animations||{})])];
            control(parent,'Animation',data.id,id=>update({...data,id}),{options:ids.map(id=>[id,id])});
        }
    }],
    [Component.wander,{
        label:'Wandering',create:()=>({radius:1,speed:1}),
        render({parent,data,update}){
            number(parent,'Radius',data.radius,radius=>update({...data,radius}),1);
            number(parent,'Speed',data.speed,speed=>update({...data,speed}),0.1,0.1);
        }
    }],
    [Component.dialogue,{
        label:'Dialogue',create:()=>[{lines:['Hello.'],effects:[]}],
        render({parent,data,project,update}){
            const draft = {nodes:structuredClone(data)};
            dialogueEditor({parent,value:draft,project,commit:action=>{
                action();
                update(draft.nodes);
            }});
        }
    }]
]);

export function componentInspector({parent,record,project,commit}){
    const components = record.components;
    const current = components.get(Component.position);
    const map = project.world.maps[current.mapId];
    const position = group(parent,'Position','Required component');
    function move(x,y){
        if(!Number.isInteger(x)||!Number.isInteger(y)||!map||
            blockedTile(map,project.tilesets,x,y)||
            map.events.some(e=>e.entityId!==record.id&&e.x===x&&e.y===y)){
            alert('Choose an unoccupied walkable cell.');
            return;
        }
        const spawn = project.scenario.spawn;
        if(spawn.map===current.mapId&&spawn.x===x&&spawn.y===y){
            alert('Cell is reserved for the player.');
            return;
        }
        commit(()=>components.move(x,y));
    }
    number(position,'X',current.x,x=>move(x,current.y));
    number(position,'Y',current.y,y=>move(current.x,y));
    for(const [type,definition] of componentEditors){
        if(!components.has(type)){
            continue;
        }
        const panel = group(parent,definition.label);
        definition.render({parent:panel,data:components.get(type),project,
            update:data=>commit(()=>components.set(type,data))});
        button(panel,'Remove component',()=>{
            if(confirm('Remove '+definition.label+'?')){
                commit(()=>components.remove(type));
            }
        });
    }
    const missing = [...componentEditors].filter(([type])=>!components.has(type));
    if(!missing.length){
        return;
    }
    const panel = group(parent,'Add component');
    const select = el('select',panel);
    select.setAttribute('aria-label','Component type');
    for(const [type,definition] of missing){
        el('option',select,definition.label).value=type;
    }
    button(panel,'Add component',()=>commit(()=>
        components.set(select.value,componentEditors.get(select.value).create())));
}
