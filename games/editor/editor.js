import {createCartridgeStore,cartridgeKey} from '../engine/cartridge-store.js';
import {encodeMapVersion} from '../engine/map-ecs.js';
import {decodeProject} from '../engine/project-ecs.js';
import {createAuthoringWorld} from './authoring-world.js';
import {ensureEntityIds} from '../engine/entity-ids.js';
import {characterCommands} from './character-commands.js';
import {presentationEditor} from './presentation-editor.js';
import {collectionCommands} from './resource-commands.js';
import {resourceEditor,editors} from './resource-editors.js?v=nav-2';
import {resourceCatalog} from './resource-catalog.js?v=ecs-1';
import {resourceBrowser} from './resource-browser.js';
import {createResourcePreview} from './resource-preview.js';
import {createNativeStudyProject, studies} from '../../examples/study-maps.js';
import {History} from './history.js';
import {createElement,createButton} from './ui.js?v=nav-2';
import {mapVersions} from './map-versions.js';
import {createPropertyEditor} from './property-editor.js';
import {animationEditor} from './animation-editor.js';
import {visualMap} from './visual-map.js';
import {compileNativeProject,readNativeProject} from '../engine/project.js?v=ecs-project-2';
const root=document.querySelector('#rpg-editor'),base=new URL('../willowbrook/',import.meta.url);
const response=await fetch(new URL('project.json',base));
if(!response.ok)throw Error('Cannot load Willowbrook project');
const nativeWillowbrook=await response.json();
const willowbrook=decodeProject(nativeWillowbrook);
const requested=new URL(location.href).searchParams.get('game');
const study=Object.hasOwn(studies,requested);
const initialNative=study?createNativeStudyProject(nativeWillowbrook,requested):nativeWillowbrook;
let original=decodeProject(initialNative);
ensureEntityIds(original.world.maps);
let p=structuredClone(original),section='Maps',mapId=p.scenario.spawn.map;
const history=new History();
const authoring=createAuthoringWorld({nativeOnly:true});
p=authoring.restore(initialNative);
const versions=new Map(), baselines=new Map();
const signature=(map)=>JSON.stringify(map);
let originalNative=authoring.snapshot(p);
let savedProjectSignature=signature(originalNative);
function dirty(id){return signature(encodeMapVersion(authoring.snapshot(p),id))!==(baselines.get(id)??(original.world.maps[id]?signature(encodeMapVersion(originalNative,id)):undefined));}
window.addEventListener('beforeunload',e=>{if(signature(authoring.snapshot(p))!==savedProjectSignature){e.preventDefault();e.returnValue='';}});
const mapViews=new Map();
const resourceSelections=new Map();
const el=(tag,txt,parent=root)=>createElement(tag,parent,txt);
const bar=el('div'),status=el('p','Ready'),nav=el('div'),body=el('div');bar.className='editor-bar editor-project-bar';nav.className='editor-bar editor-navigation';status.setAttribute('role','status');
function button(parent,label,fn){return createButton(parent,label,fn,error=>{status.textContent=error.message;});}
function checkpoint(){history.checkpoint(authoring.snapshot(p));}
function undoEdit(){const previous=history.undo(authoring.snapshot(p));if(!previous){status.textContent='Nothing to undo';return;}p=authoring.restore(previous);render();status.textContent='Undone';}
function redoEdit(){const next=history.redo(authoring.snapshot(p));if(!next){status.textContent='Nothing to redo';return;}p=authoring.restore(next);render();status.textContent='Redone';}
function change(fn){checkpoint();fn();render();}
function cartridgeProject(){
    return authoring.snapshot(p);
}
button(bar,'Export JSON',()=>{const exported=authoring.snapshot(p);if(exported.id===willowbrook.id)exported.id='willowbrook-map-editor';compileNativeProject(exported);const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=exported.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Exported';}).hidden=study;
button(bar,'Reset local game data',()=>{
    if(!confirm('Delete all locally saved games, cartridges and map versions for this wiki?'))return;
    globalThis.ConsoleWrapper.resetLocalData();
    savedProjectSignature=signature(authoring.snapshot(p));
    location.reload();
});
button(bar,'Validate',()=>{compileNativeProject(authoring.snapshot(p));status.textContent='Project valid';});
button(bar,'Undo',undoEdit);button(bar,'Redo',redoEdit);
const file=el('input',undefined,bar);file.type='file';file.accept='.json';file.setAttribute('aria-label','Import project');file.onchange=async()=>{try{const next=await readNativeProject(file.files[0]);change(()=>{p=authoring.restore(next);original=structuredClone(p);originalNative=authoring.snapshot(p);versions.clear();baselines.clear();mapViews.clear();resourceSelections.clear();});}catch(e){status.textContent=e.message;}};
const cartridges=createCartridgeStore();
const cartridgeLabel=el('label','Cartridge version',bar);
const cartridgeSelect=el('select',undefined,cartridgeLabel);
const versionName=el('input',undefined,bar);
versionName.placeholder='Version name';
versionName.maxLength=64;
function refreshCartridges(){
    cartridgeSelect.replaceChildren();
    el('option','Select saved cartridge',cartridgeSelect).value='';
    for(const record of cartridges.list()){
        el('option',record.title+' — '+record.version,cartridgeSelect).value=JSON.stringify([record.id,record.version]);
    }
}
button(bar,'Save cartridge',()=>{
    const record=cartridges.save(cartridgeProject(),versionName.value);
    refreshCartridges();
    cartridgeSelect.value=JSON.stringify([record.id,record.version]);
    savedProjectSignature=signature(authoring.snapshot(p));
    status.textContent='Saved cartridge '+record.version;
});
button(bar,'Update cartridge',()=>{
    if(!cartridgeSelect.value)return;
    const [id,version]=JSON.parse(cartridgeSelect.value);
    if(id!==p.id)throw Error('Select a version of the current project');
    if(confirm('Overwrite cartridge '+version+'?')){
        cartridges.save(cartridgeProject(),version,{replace:true});
        savedProjectSignature=signature(authoring.snapshot(p));
        status.textContent='Updated cartridge '+version;
    }
});
button(bar,'Load cartridge',()=>{
    if(!cartridgeSelect.value)return;
    const [id,version]=JSON.parse(cartridgeSelect.value);
    const next=cartridges.loadNative(id,version);
    if(!confirm('Replace current editor draft?'))return;
    change(()=>{p=authoring.restore(next);original=structuredClone(p);originalNative=authoring.snapshot(p);versions.clear();baselines.clear();mapViews.clear();resourceSelections.clear();});
    savedProjectSignature=signature(authoring.snapshot(p));
    versionName.value=version;
    status.textContent='Loaded cartridge '+version;
});
button(bar,'Delete cartridge',()=>{
    if(!cartridgeSelect.value)return;
    const [id,version]=JSON.parse(cartridgeSelect.value);
    if(!confirm('Delete cartridge '+version+'?'))return;
    cartridges.remove(id,version);
    refreshCartridges();
    status.textContent='Deleted cartridge; editor draft retained.';
});
window.addEventListener('storage',event=>{
    if(event.key!==cartridgeKey&&event.key!==null)return;
    const selected=cartridgeSelect.value;
    try{
        refreshCartridges();
        if([...cartridgeSelect.options].some(option=>option.value===selected))cartridgeSelect.value=selected;
    }catch(error){status.textContent=error.message;}
});
try{refreshCartridges();}catch(error){status.textContent=error.message;}
const navButtons={};for(const name of ['Maps','Tilesets','Player','Items','Characters','Objects','Enemies','Quests','Presentation','Animations','Full project'])navButtons[name]=button(nav,name,()=>{section=name;render();});
const {field,inspect,json,asset}=createPropertyEditor({el,button,checkpoint,change});
const gameLabel=el('label','Game / example',bar),gameSelect=el('select',undefined,gameLabel);
for(const [id,title] of [[willowbrook.id,willowbrook.scenario.title],...Object.entries(studies).map(([id,v])=>[id,v.name])])el('option',title,gameSelect).value=id;
gameSelect.value=p.id;gameSelect.onchange=()=>{const url=new URL(location.href);if(gameSelect.value===willowbrook.id)url.searchParams.delete('game');else url.searchParams.set('game',gameSelect.value);location.assign(url.href);};
function maps(){const maps=p.world.maps;if(!maps[mapId])mapId=Object.keys(maps)[0];const settings=el('div',undefined,body);settings.className='editor-map-settings';const mapLabel=el('label','Map',settings);const sel=el('select',undefined,mapLabel);for(const id of Object.keys(maps))el('option',id,sel).value=id;sel.value=mapId;sel.onchange=()=>{mapId=sel.value;render();};
 button(settings,'New map',()=>{const id=prompt('Unique map ID');if(!id||Object.hasOwn(maps,id)||!/^[a-z0-9_-]+$/.test(id))return;change(()=>{maps[id]={name:id,world:{x:30,y:46,label:id},tileset:Object.keys(p.tilesets.sets)[0],tiles:['########','#......#','#......#','########'],events:[]};mapId=id;});});
 const m=maps[mapId];if(!m)return;field(settings,'Name',m.name,v=>m.name=v);const setLabel=el('label','Base tileset',settings),set=el('select',undefined,setLabel);for(const id of Object.keys(p.tilesets.sets))el('option',id,set).value=id;set.value=m.tileset;set.onchange=()=>change(()=>m.tileset=set.value);
 button(settings,'Resize map',()=>{const w=Number(prompt('Width',m.tiles[0].length)),h=Number(prompt('Height',m.tiles.length));if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>128||h>128)throw Error('Dimensions 1–128');if([...authoring.world.query('position')].some(id=>{const pos=authoring.world.get(id,'position');return (pos.mapId??pos.map)===mapId&&(pos.x>=w||pos.y>=h);}))throw Error('Move events and spawn inside the new bounds before resizing');if([...authoring.world.query('interaction')].some(id=>{const to=authoring.world.get(id,'interaction').to;return to?.map===mapId&&(to.x>=w||to.y>=h);}))throw Error('Move incoming exits inside the new bounds before resizing');change(()=>{m.tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>m.tiles[y]?.[x]||'.').join(''));for(const [id,grid] of Object.entries(m.layers||{}))m.layers[id]=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>grid[y]?.[x]??null));});});
 mapVersions(settings,m,{p,mapId,original,study,versions,baselines,signature,dirty,el,button,checkpoint,change,render,status,snapshot:()=>authoring.snapshot(p),originalMap:()=>originalNative.world.maps[mapId]?encodeMapVersion(originalNative,mapId):null,replaceMap:candidate=>{p=authoring.replaceMap(p,mapId,candidate);}});
 if(!mapViews.has(mapId))mapViews.set(mapId,new URL(location.href).searchParams.get('layer')==='collision'?{layer:'collision',visible:{collision:true},tool:'moveCollision'}:{});
 visualMap({body,p,m,world:authoring.world,base,checkpoint,render,inspect,status,undoEdit,redoEdit,view:mapViews.get(mapId)});
 const details=el('details',undefined,body);el('summary','World position',details);inspect(details,m.world);
}
function render(){authoring.projectViews(p);document.body.classList.remove('rpg-map-expanded');body.replaceChildren();for(const [name,b] of Object.entries(navButtons))b.setAttribute('aria-pressed',String(name===section));el('h2',section,body);if(section==='Maps'){maps();return;}if(section==='Animations'){animationEditor({body,p,base,checkpoint});return;}const s=p.scenario;let value,assign;
 if(editors.has(section)){
    if(!resourceSelections.has(section))resourceSelections.set(section,{});
    const selection=resourceSelections.get(section);
    const commands=['Items','Enemies','Quests'].includes(section)?collectionCommands(p,section,change,selection,authoring.world):['Characters','Objects'].includes(section)?characterCommands(p,change,selection,section==='Objects'?'object':'character',authoring.world,{projectLegacy:false}):null;
    const preview=createResourcePreview({images:p.tilesets.images,base});
    resourceBrowser({
        parent:body,records:resourceCatalog(p,section,authoring.world),selection,
        preview,
        commands,onError:error=>{status.textContent=error.message;},
        edit:(parent,record)=>resourceEditor({parent,record,kind:section,project:p,commit:change,preview,base})
    });
    if(section==='Characters')el('p','New characters are placed on the first available walkable cell. Use Maps to adjust their location.',body);

    return;
 }
 if(section==='Presentation'){presentationEditor({parent:body,project:p,commit:change});return;}
 else{value=authoring.snapshot(p);assign=v=>{const native=v;compileNativeProject(native);p=authoring.restore(native);};}
 json(body,value,assign);}
render();
