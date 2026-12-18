import {resourceCatalog} from './resource-catalog.js';
import {resourceBrowser} from './resource-browser.js';
import {createResourcePreview} from './resource-preview.js';
import {createStudyProject, studies} from '../../examples/study-maps.js';
import {History} from './history.js';
import {createElement,createButton} from './ui.js';
import {mapVersions} from './map-versions.js';
import {createPropertyEditor} from './property-editor.js';
import {animationEditor} from './animation-editor.js';
import {visualMap} from './visual-map.js';
import {compileProject,readProject} from '../engine/project.js';
const root=document.querySelector('#rpg-editor'),base=new URL('../willowbrook/',import.meta.url);
const response=await fetch(new URL('project.json',base));
if(!response.ok)throw Error('Cannot load Willowbrook project');
const willowbrook=await response.json();
const requested=new URL(location.href).searchParams.get('game');
const study=Object.hasOwn(studies,requested);
let original=study?createStudyProject(willowbrook,requested):willowbrook;
let p=structuredClone(original),section='Maps',mapId=p.scenario.spawn.map;
const history=new History();
const versions=new Map(), baselines=new Map();
const signature=(map)=>JSON.stringify(map);
function dirty(id){return signature(p.world.maps[id])!==(baselines.get(id)??signature(original.world.maps[id]));}
window.addEventListener('beforeunload',e=>{if(Object.keys(p.world.maps).some(dirty)){e.preventDefault();e.returnValue='';}});
const mapViews=new Map();
const resourceSelections=new Map();
const el=(tag,txt,parent=root)=>createElement(tag,parent,txt);
const bar=el('div'),status=el('p','Ready'),nav=el('div'),body=el('div');bar.className='editor-bar editor-project-bar';nav.className='editor-bar editor-navigation';status.setAttribute('role','status');
function button(parent,label,fn){return createButton(parent,label,fn,error=>{status.textContent=error.message;});}
function checkpoint(){history.checkpoint(p);}
function undoEdit(){const previous=history.undo(p);if(!previous){status.textContent='Nothing to undo';return;}p=previous;render();status.textContent='Undone';}
function redoEdit(){const next=history.redo(p);if(!next){status.textContent='Nothing to redo';return;}p=next;render();status.textContent='Redone';}
function change(fn){checkpoint();fn();render();}
button(bar,'Export JSON',()=>{const exported=structuredClone(p);if(exported.id===willowbrook.id)exported.id='willowbrook-map-editor';compileProject(exported);const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=exported.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Exported';}).hidden=study;
button(bar,'Validate',()=>{compileProject(p);status.textContent='Project valid';});
button(bar,'Undo',undoEdit);button(bar,'Redo',redoEdit);
const file=el('input',undefined,bar);file.type='file';file.accept='.json';file.setAttribute('aria-label','Import project');file.onchange=async()=>{try{const next=await readProject(file.files[0]);change(()=>{p=next;original=structuredClone(next);versions.clear();baselines.clear();mapViews.clear();});}catch(e){status.textContent=e.message;}};
const navButtons={};for(const name of ['Maps','Tilesets','Player & settings','Items','Characters','Enemies','Quests','Presentation','Animations','Full project'])navButtons[name]=button(nav,name,()=>{section=name;render();});
const {field,inspect,json,asset}=createPropertyEditor({el,button,checkpoint,change});
const gameLabel=el('label','Game / example',bar),gameSelect=el('select',undefined,gameLabel);
for(const [id,title] of [[willowbrook.id,willowbrook.scenario.title],...Object.entries(studies).map(([id,v])=>[id,v.name])])el('option',title,gameSelect).value=id;
gameSelect.value=p.id;gameSelect.onchange=()=>{const url=new URL(location.href);if(gameSelect.value===willowbrook.id)url.searchParams.delete('game');else url.searchParams.set('game',gameSelect.value);location.assign(url.href);};
function maps(){const maps=p.world.maps;if(!maps[mapId])mapId=Object.keys(maps)[0];const settings=el('div',undefined,body);settings.className='editor-map-settings';const mapLabel=el('label','Map',settings);const sel=el('select',undefined,mapLabel);for(const id of Object.keys(maps))el('option',id,sel).value=id;sel.value=mapId;sel.onchange=()=>{mapId=sel.value;render();};
 button(settings,'New map',()=>{const id=prompt('Unique map ID');if(!id||Object.hasOwn(maps,id)||!/^[a-z0-9_-]+$/.test(id))return;change(()=>{maps[id]={name:id,world:{x:30,y:46,label:id},tileset:Object.keys(p.tilesets.sets)[0],tiles:['########','#......#','#......#','########'],events:[]};mapId=id;});});
 const m=maps[mapId];if(!m)return;field(settings,'Name',m.name,v=>m.name=v);const setLabel=el('label','Base tileset',settings),set=el('select',undefined,setLabel);for(const id of Object.keys(p.tilesets.sets))el('option',id,set).value=id;set.value=m.tileset;set.onchange=()=>change(()=>m.tileset=set.value);
 button(settings,'Resize map',()=>{const w=Number(prompt('Width',m.tiles[0].length)),h=Number(prompt('Height',m.tiles.length));if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>128||h>128)throw Error('Dimensions 1–128');if(m.events.some(e=>e.x>=w||e.y>=h)|| (p.scenario.spawn?.map===mapId&&(p.scenario.spawn.x>=w||p.scenario.spawn.y>=h)))throw Error('Move events and spawn inside the new bounds before resizing');if(Object.values(maps).some(map=>map.events.some(e=>e.to?.map===mapId&&(e.to.x>=w||e.to.y>=h))))throw Error('Move incoming exits inside the new bounds before resizing');change(()=>{m.tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>m.tiles[y]?.[x]||'.').join(''));for(const [id,grid] of Object.entries(m.layers||{}))m.layers[id]=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>grid[y]?.[x]??null));});});
 mapVersions(settings,m,{p,mapId,original,study,versions,baselines,signature,dirty,el,button,checkpoint,change,render,status});
 if(!mapViews.has(mapId))mapViews.set(mapId,new URL(location.href).searchParams.get('layer')==='collision'?{layer:'collision',visible:{collision:true},tool:'moveCollision'}:{});
 visualMap({body,p,m,base,checkpoint,render,inspect,status,undoEdit,redoEdit,view:mapViews.get(mapId)});
 const details=el('details',undefined,body);el('summary','World position & map JSON',details);inspect(details,m.world);json(details,m,v=>maps[mapId]=v);
}
function render(){document.body.classList.remove('rpg-map-expanded');body.replaceChildren();for(const [name,b] of Object.entries(navButtons))b.setAttribute('aria-pressed',String(name===section));el('h2',section,body);if(section==='Maps'){maps();return;}if(section==='Animations'){animationEditor({body,p,base,checkpoint});return;}const s=p.scenario;let value,assign;
 if(['Items','Characters','Enemies','Quests','Player & settings','Tilesets'].includes(section)){
    if(!resourceSelections.has(section))resourceSelections.set(section,{});
    resourceBrowser({parent:body,records:resourceCatalog(p,section),selection:resourceSelections.get(section),preview:createResourcePreview({images:p.tilesets.images,base}),inspect,json,field,change});
    const advanced=el('details',undefined,body);el('summary','Manage collection / advanced settings',advanced);
    if(section==='Characters'){el('p','Add or remove characters in the map cell inspector.',advanced);return;}
    const collection=section==='Items'?s.items:section==='Enemies'?s.enemies:section==='Quests'?s.quests:section==='Tilesets'?p.tilesets:s;
    if(section==='Tilesets'){const id=field(advanced,'Image ID','new',()=>{});asset(advanced,url=>p.tilesets.images[id.value]=url);}
    if(section==='Player & settings')field(advanced,'Project ID',p.id,v=>p.id=v);
    if(section==='Quests'){el('h3','Hints',advanced);inspect(advanced,s.questHints||={});}
    inspect(advanced,collection);
    json(advanced,collection,next=>{if(section==='Items')s.items=next;else if(section==='Enemies')s.enemies=next;else if(section==='Quests')s.quests=next;else if(section==='Tilesets')p.tilesets=next;else p.scenario=next;});
    return;
 }
 if(section==='Presentation'){value=p.presentation;assign=v=>p.presentation=v;el('p','Sprite atlas: 24px cells, four columns.',body);asset(body,url=>p.presentation.spriteImage=url);}
 else{value=p;assign=v=>p=v;}
 inspect(body,value);json(body,value,assign);}
render();
