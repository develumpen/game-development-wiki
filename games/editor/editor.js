import {compileProject,readProject} from '../engine/project.js';
import {drawTerrain} from '../engine/world.js';
const root=document.querySelector('#rpg-editor'),base=new URL('../innsmouth/',import.meta.url);
let p=await (await fetch(new URL('project.json',base))).json(),section='Maps',mapId='town',brush='.',mode='paint',selected=null,undo=[];
const el=(tag,txt,parent=root)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;parent.append(n);return n;};
const bar=el('div'),status=el('p','Ready'),nav=el('div'),body=el('div');bar.className=nav.className='editor-bar';status.setAttribute('role','status');
function button(parent,label,fn){const b=el('button',label,parent);b.onclick=()=>{try{fn()}catch(e){status.textContent=e.message;}};return b;}
function checkpoint(){undo.push(JSON.stringify(p));if(undo.length>30)undo.shift();}
function change(fn){checkpoint();fn();render();}
button(bar,'Export JSON',()=>{compileProject(p);const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=p.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Exported';});
button(bar,'Validate',()=>{compileProject(p);status.textContent='Project valid';});
button(bar,'Undo',()=>{if(undo.length){p=JSON.parse(undo.pop());render();}});
const file=el('input',undefined,bar);file.type='file';file.accept='.json';file.setAttribute('aria-label','Import project');file.onchange=async()=>{try{const next=await readProject(file.files[0]);change(()=>p=next);}catch(e){status.textContent=e.message;}};
for(const name of ['Maps','Tilesets','Player & settings','Items','Enemies','Quests','Presentation','Full project'])button(nav,name,()=>{section=name;render();});
function field(parent,label,value,assign){const l=el('label',label,parent),i=el('input',undefined,l);i.type=typeof value==='number'?'number':typeof value==='boolean'?'checkbox':'text';if(i.type==='checkbox')i.checked=value;else i.value=value??'';i.onchange=()=>{checkpoint();assign(i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value);};return i;}
function inspect(parent,obj,depth=0){for(const k of Object.keys(obj)){const val=obj[k],row=el('div',undefined,parent);row.className='editor-field';if(val&&typeof val==='object'){const d=el('details',undefined,row);d.open=depth<1;el('summary',k,d);inspect(d,val,depth+1);}else field(row,k,val,v=>obj[k]=v);button(row,'Remove',()=>change(()=>Array.isArray(obj)?obj.splice(Number(k),1):delete obj[k]));}
 button(parent,'Add field / entry',()=>{const k=Array.isArray(obj)?obj.length:prompt('Property name');if(k===null||['__proto__','constructor','prototype'].includes(k))return;const raw=prompt('JSON value','{}');if(raw!==null)change(()=>obj[k]=JSON.parse(raw));});}
function json(parent,value,assign){const d=el('details',undefined,parent);el('summary','Advanced JSON',d);const area=el('textarea',undefined,d);area.value=JSON.stringify(value,null,2);area.rows=16;button(d,'Apply JSON',()=>{const next=JSON.parse(area.value);change(()=>assign(next));});}
function asset(parent,assign){const i=el('input',undefined,parent);i.type='file';i.accept='image/png';i.onchange=()=>{const reader=new FileReader();reader.onload=()=>change(()=>assign(reader.result));reader.readAsDataURL(i.files[0]);};}
function maps(){const maps=p.world.maps;if(!maps[mapId])mapId=Object.keys(maps)[0];const sel=el('select',undefined,body);for(const id of Object.keys(maps))el('option',id,sel).value=id;sel.value=mapId;sel.onchange=()=>{mapId=sel.value;selected=null;render();};
 button(body,'New map',()=>{const id=prompt('Unique map ID');if(!id||Object.hasOwn(maps,id)||!/^[a-z0-9_-]+$/.test(id))return;change(()=>{maps[id]={name:id,world:{x:30,y:46,label:id},tileset:Object.keys(p.tilesets.sets)[0],tiles:['########','#......#','#......#','########'],events:[]};mapId=id;selected=null;});});
 const m=maps[mapId];if(!m)return;field(body,'Name',m.name,v=>m.name=v);field(body,'Tileset',m.tileset,v=>{m.tileset=v;render();});
 const tools=el('div',undefined,body);tools.className='editor-bar';for(const k of Object.keys(p.tilesets.tiles))button(tools,'Tile '+k,()=>{brush=k;mode='paint';status.textContent='Painting '+k;});button(tools,'Place / select event',()=>{mode='event';status.textContent='Select a cell';});
 button(tools,'Resize',()=>{const w=Number(prompt('Width',m.tiles[0].length)),h=Number(prompt('Height',m.tiles.length));if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>128||h>128)throw Error('Dimensions 1–128');change(()=>m.tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>m.tiles[y]?.[x]||brush).join('')));});
 const scroll=el('div',undefined,body);scroll.className='editor-map';const c=el('canvas',undefined,scroll),size=p.tilesets.tileSize;c.width=m.tiles[0].length*size;c.height=m.tiles.length*size;c.style.width=c.width*2+'px';const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 const images=Object.fromEntries(Object.entries(p.tilesets.images).map(([id,path])=>{const img=new Image();img.src=new URL(path,base).href;return [id,img];}));
 function paint(){ctx.fillStyle='#394553';ctx.fillRect(0,0,c.width,c.height);drawTerrain(ctx,m,p.tilesets,images,0,0);for(const e of m.events){ctx.fillStyle=e.pass?'#6fc98a':'#e3b66d';ctx.fillRect(e.x*size+2,e.y*size+2,5,5);}if(selected){ctx.strokeStyle='white';ctx.strokeRect(selected.x*size+.5,selected.y*size+.5,size-1,size-1);}}
 for(const img of Object.values(images))img.onload=paint;paint();
 c.onpointerdown=e=>{const r=c.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*c.width/r.width/size),y=Math.floor((e.clientY-r.top)*c.height/r.height/size);if(!m.tiles[y]?.[x])return;if(mode==='paint'){checkpoint();m.tiles[y]=m.tiles[y].slice(0,x)+brush+m.tiles[y].slice(x+1);paint();}else{selected={x,y};render();}};
 if(selected){el('h3','Events at '+selected.x+', '+selected.y,body);button(body,'Add event',()=>change(()=>m.events.push({...selected,sprite:'npc',nodes:[{lines:['Hello.'],effects:[]}]})));for(const e of m.events.filter(e=>e.x===selected.x&&e.y===selected.y)){inspect(body,e);button(body,'Delete event',()=>change(()=>m.events.splice(m.events.indexOf(e),1)));}}
 el('h3','World position',body);inspect(body,m.world);json(body,m,v=>maps[mapId]=v);
}
function render(){body.replaceChildren();el('h2',section,body);if(section==='Maps'){maps();return;}const s=p.scenario;let value,assign;
 if(section==='Tilesets'){value=p.tilesets;assign=v=>p.tilesets=v;const id=field(body,'Image ID','new',()=>{});asset(body,url=>p.tilesets.images[id.value]=url);}
 else if(section==='Player & settings'){value=s;assign=v=>p.scenario=v;field(body,'Project ID',p.id,v=>p.id=v);}
 else if(section==='Items'){value=s.items;assign=v=>s.items=v;}
 else if(section==='Enemies'){value=s.enemies;assign=v=>s.enemies=v;}
 else if(section==='Quests'){value=s.quests;assign=v=>s.quests=v;el('h3','Hints',body);inspect(body,s.questHints||={});}
 else if(section==='Presentation'){value=p.presentation;assign=v=>p.presentation=v;el('p','Sprite atlas: 24px cells, four columns.',body);asset(body,url=>p.presentation.spriteImage=url);}
 else{value=p;assign=v=>p=v;}
 inspect(body,value);json(body,value,assign);}
render();
