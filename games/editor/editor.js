import {createStudyProject, studies, mapFormat} from '../../examples/study-maps.js';
import {studyDescriptor} from '../../examples/tilemap-study.js';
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
let p=structuredClone(original),section='Maps',mapId=p.scenario.spawn.map,selected=null,undo=[],redo=[];
const versions=new Map(), baselines=new Map();
const signature=(map)=>JSON.stringify(map);
function dirty(id){return signature(p.world.maps[id])!==(baselines.get(id)??signature(original.world.maps[id]));}
window.addEventListener('beforeunload',e=>{if(Object.keys(p.world.maps).some(dirty)){e.preventDefault();e.returnValue='';}});
const mapViews=new Map();
const el=(tag,txt,parent=root)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;parent.append(n);return n;};
const bar=el('div'),status=el('p','Ready'),nav=el('div'),body=el('div');bar.className=nav.className='editor-bar';status.setAttribute('role','status');
function button(parent,label,fn){const b=el('button',label,parent);b.onclick=()=>{try{fn()}catch(e){status.textContent=e.message;}};return b;}
function checkpoint(){undo.push(JSON.stringify(p));if(undo.length>50)undo.shift();redo=[];}
function undoEdit(){if(!undo.length){status.textContent='Nothing to undo';return;}redo.push(JSON.stringify(p));p=JSON.parse(undo.pop());render();status.textContent='Undone';}
function redoEdit(){if(!redo.length){status.textContent='Nothing to redo';return;}undo.push(JSON.stringify(p));p=JSON.parse(redo.pop());render();status.textContent='Redone';}
function change(fn){checkpoint();fn();render();}
button(bar,'Export JSON',()=>{const exported=structuredClone(p);if(exported.id===willowbrook.id)exported.id='willowbrook-map-editor';compileProject(exported);const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=exported.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Exported';}).hidden=study;
button(bar,'Validate',()=>{compileProject(p);status.textContent='Project valid';});
button(bar,'Undo',undoEdit);button(bar,'Redo',redoEdit);
const file=el('input',undefined,bar);file.type='file';file.accept='.json';file.setAttribute('aria-label','Import project');file.onchange=async()=>{try{const next=await readProject(file.files[0]);change(()=>{p=next;original=structuredClone(next);versions.clear();baselines.clear();mapViews.clear();});}catch(e){status.textContent=e.message;}};
const navButtons={};for(const name of ['Maps','Tilesets','Player & settings','Items','Enemies','Quests','Presentation','Animations','Full project'])navButtons[name]=button(nav,name,()=>{section=name;render();});
function field(parent,label,value,assign){const l=el('label',label,parent),i=el('input',undefined,l);i.type=typeof value==='number'?'number':typeof value==='boolean'?'checkbox':'text';if(i.type==='checkbox')i.checked=value;else i.value=value??'';i.onchange=()=>{checkpoint();assign(i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value);};return i;}
function inspect(parent,obj,depth=0){for(const k of Object.keys(obj)){const val=obj[k],row=el('div',undefined,parent);row.className='editor-field';if(val&&typeof val==='object'){const d=el('details',undefined,row);d.open=depth<1;el('summary',k,d);inspect(d,val,depth+1);}else field(row,k,val,v=>obj[k]=v);button(row,'Remove',()=>change(()=>Array.isArray(obj)?obj.splice(Number(k),1):delete obj[k]));}
 button(parent,'Add field / entry',()=>{const k=Array.isArray(obj)?obj.length:prompt('Property name');if(k===null||['__proto__','constructor','prototype'].includes(k))return;const raw=prompt('JSON value','{}');if(raw!==null)change(()=>obj[k]=JSON.parse(raw));});}
function json(parent,value,assign){const d=el('details',undefined,parent);el('summary','Advanced JSON',d);const area=el('textarea',undefined,d);area.value=JSON.stringify(value,null,2);area.rows=16;button(d,'Apply JSON',()=>{const next=JSON.parse(area.value);change(()=>assign(next));});}
function asset(parent,assign){const i=el('input',undefined,parent);i.type='file';i.accept='image/png';i.onchange=()=>{const reader=new FileReader();reader.onload=()=>change(()=>assign(reader.result));reader.readAsDataURL(i.files[0]);};}
function mapVersions(parent,m){
 const store=globalThis.ConsoleWrapper?.mapVersions;
 if(!store){el('p','Map version storage unavailable.',parent);return;}
 const row=el('div',undefined,parent);row.className='editor-bar';
 const label=el('label','Saved map version',row),sel=el('select',undefined,label);
 el('option','Original / new draft',sel).value='';
 for(const record of store.list(p.id,mapId))if(record.format===mapFormat)el('option',record.version,sel).value=record.version;
 sel.value=versions.get(mapId)||'';
 const name=el('input',undefined,row);name.placeholder='New version name';name.maxLength=64;name.setAttribute('aria-label','New version name');
 const validate=candidate=>{const checked=structuredClone(p);checked.world.maps[mapId]=structuredClone(candidate);compileProject(checked);if(study&&studyDescriptor(original).validate(candidate)===false)throw Error('Incompatible study map');};
 const load=()=>{const previous=versions.get(mapId)||'';try{if(dirty(mapId)&&!confirm('Discard unsaved map changes?')){sel.value=previous;return;}const record=sel.value?store.get(p.id,mapId,sel.value):null;if(sel.value&&record?.format!==mapFormat)throw Error('Version unavailable');const candidate=structuredClone(record?.data??original.world.maps[mapId]);if(!candidate)throw Error('No original map');validate(candidate);checkpoint();p.world.maps[mapId]=candidate;versions.set(mapId,sel.value);baselines.set(mapId,signature(candidate));render();status.textContent='Map loaded';}catch(e){sel.value=previous;status.textContent=e.message;}};
 sel.onchange=load;
 function save(value,replace){validate(m);const record=store.save(p.id,mapId,value,mapFormat,m,{replace});versions.set(mapId,record.version);baselines.set(mapId,signature(m));render();status.textContent='Saved '+record.version+'. Select it in the matching game console settings.';}
 button(row,'Save as new',()=>save(name.value,false));
 button(row,'Update selected',()=>{if(sel.value&&confirm('Overwrite '+sel.value+'?'))save(sel.value,true);}).disabled=!sel.value;
 button(row,'Delete selected',()=>{if(sel.value&&confirm('Delete '+sel.value+'?')){store.remove(p.id,mapId,sel.value);versions.delete(mapId);baselines.delete(mapId);render();status.textContent='Deleted version; draft retained.';}}).disabled=!sel.value;
 button(row,'Reset collision',()=>{if(!confirm('Restore original collision overrides?'))return;const grid=original.world.maps[mapId]?.layers?.collision;if(grid&&(grid.length!==m.tiles.length||grid.some(r=>r.length!==m.tiles[0].length)))throw Error('Original collision dimensions differ');change(()=>{if(grid)(m.layers??={}).collision=structuredClone(grid);else if(m.layers)delete m.layers.collision;});});
 const active=store.settings(p.id),selected=active.selections.find(s=>s.mapId===mapId)?.version;
 el('p',(dirty(mapId)?'Unsaved map changes. ':'')+(active.enabled&&selected?'Game debug version: '+selected:'Game uses original map.'),parent);
}
const gameLabel=el('label','Game / example',bar),gameSelect=el('select',undefined,gameLabel);
for(const [id,title] of [[willowbrook.id,willowbrook.scenario.title],...Object.entries(studies).map(([id,v])=>[id,v.name])])el('option',title,gameSelect).value=id;
gameSelect.value=p.id;gameSelect.onchange=()=>{const url=new URL(location.href);if(gameSelect.value===willowbrook.id)url.searchParams.delete('game');else url.searchParams.set('game',gameSelect.value);location.assign(url.href);};
function maps(){const maps=p.world.maps;if(!maps[mapId])mapId=Object.keys(maps)[0];const settings=el('div',undefined,body);settings.className='editor-map-settings';const mapLabel=el('label','Map',settings);const sel=el('select',undefined,mapLabel);for(const id of Object.keys(maps))el('option',id,sel).value=id;sel.value=mapId;sel.onchange=()=>{mapId=sel.value;selected=null;render();};
 button(settings,'New map',()=>{const id=prompt('Unique map ID');if(!id||Object.hasOwn(maps,id)||!/^[a-z0-9_-]+$/.test(id))return;change(()=>{maps[id]={name:id,world:{x:30,y:46,label:id},tileset:Object.keys(p.tilesets.sets)[0],tiles:['########','#......#','#......#','########'],events:[]};mapId=id;selected=null;});});
 const m=maps[mapId];if(!m)return;field(settings,'Name',m.name,v=>m.name=v);const setLabel=el('label','Base tileset',settings),set=el('select',undefined,setLabel);for(const id of Object.keys(p.tilesets.sets))el('option',id,set).value=id;set.value=m.tileset;set.onchange=()=>change(()=>m.tileset=set.value);
 button(settings,'Resize map',()=>{const w=Number(prompt('Width',m.tiles[0].length)),h=Number(prompt('Height',m.tiles.length));if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>128||h>128)throw Error('Dimensions 1–128');if(m.events.some(e=>e.x>=w||e.y>=h)|| (p.scenario.spawn?.map===mapId&&(p.scenario.spawn.x>=w||p.scenario.spawn.y>=h)))throw Error('Move events and spawn inside the new bounds before resizing');if(Object.values(maps).some(map=>map.events.some(e=>e.to?.map===mapId&&(e.to.x>=w||e.to.y>=h))))throw Error('Move incoming exits inside the new bounds before resizing');change(()=>{m.tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>m.tiles[y]?.[x]||'.').join(''));for(const [id,grid] of Object.entries(m.layers||{}))m.layers[id]=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>grid[y]?.[x]??null));});});
 mapVersions(settings,m);
 if(!mapViews.has(mapId))mapViews.set(mapId,new URL(location.href).searchParams.get('layer')==='collision'?{layer:'collision',visible:{collision:true},tool:'moveCollision'}:{});
 visualMap({body,p,m,base,checkpoint,render,inspect,status,undoEdit,redoEdit,view:mapViews.get(mapId)});
 const details=el('details',undefined,body);el('summary','World position & map JSON',details);inspect(details,m.world);json(details,m,v=>maps[mapId]=v);
}
function render(){document.body.classList.remove('rpg-map-expanded');body.replaceChildren();for(const [name,b] of Object.entries(navButtons))b.setAttribute('aria-pressed',String(name===section));el('h2',section,body);if(section==='Maps'){maps();return;}if(section==='Animations'){animationEditor({body,p,base,checkpoint});return;}const s=p.scenario;let value,assign;
 if(section==='Tilesets'){value=p.tilesets;assign=v=>p.tilesets=v;const id=field(body,'Image ID','new',()=>{});asset(body,url=>p.tilesets.images[id.value]=url);}
 else if(section==='Player & settings'){value=s;assign=v=>p.scenario=v;field(body,'Project ID',p.id,v=>p.id=v);}
 else if(section==='Items'){value=s.items;assign=v=>s.items=v;}
 else if(section==='Enemies'){value=s.enemies;assign=v=>s.enemies=v;}
 else if(section==='Quests'){value=s.quests;assign=v=>s.quests=v;el('h3','Hints',body);inspect(body,s.questHints||={});}
 else if(section==='Presentation'){value=p.presentation;assign=v=>p.presentation=v;el('p','Sprite atlas: 24px cells, four columns.',body);asset(body,url=>p.presentation.spriteImage=url);}
 else{value=p;assign=v=>p=v;}
 inspect(body,value);json(body,value,assign);}
render();
