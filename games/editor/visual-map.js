import {drawTerrain,blockedTile} from '../engine/world.js';
export function visualMap({body,p,m,base,checkpoint,render,inspect,status}){
 const el=(tag,parent,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 const btn=(parent,text,fn)=>{const b=el('button',parent,text);b.onclick=fn;return b;};
 const size=p.tilesets.tileSize,width=m.tiles[0].length,height=m.tiles.length;
 let layer='background',tool='paint',brush=null,collision=true,zoom=2,drag=false,last='',visible={background:true,objects:true,foreground:true,collision:true,events:true};
 const workspace=el('div',body);workspace.className='map-workspace';
 const side=el('aside',workspace),main=el('div',workspace);main.className='map-main';
 el('h3',side,'Tilesets');const sets=el('select',side);for(const id of Object.keys(p.tilesets.sets)){el('option',sets,id).value=id;}sets.value=m.tileset;
 const atlasSelect=el('select',side);atlasSelect.setAttribute('aria-label','Atlas image');
 const palette=el('div',side);palette.className='tile-palette';
 const images=Object.fromEntries(Object.entries(p.tilesets.images).map(([id,path])=>{const img=new Image();img.src=new URL(path,base).href;return [id,img];}));
 const toolbar=el('div',main);toolbar.className='editor-bar';
 const tools={};for(const t of ['paint','erase','select'])tools[t]=btn(toolbar,t,()=>{tool=t;sync();});
 const zoomer=el('select',toolbar);for(const n of [1,2,3,4])el('option',zoomer,n+'×').value=n;zoomer.value=zoom;zoomer.onchange=()=>{zoom=Number(zoomer.value);canvas.style.width=width*size*zoom+'px';};
 const layers=el('div',side);el('h3',layers,'Layers');const layerButtons={};
 for(const id of ['background','objects','foreground','collision','events']){const row=el('div',layers);row.className='layer-row';const eye=el('input',row);eye.type='checkbox';eye.checked=true;eye.setAttribute('aria-label','Show '+id);eye.onchange=()=>{visible[id]=eye.checked;paint();};layerButtons[id]=btn(row,id,()=>{layer=id;sync();paint();});}
 btn(side,'Blocked collision',()=>{layer='collision';collision=true;tool='paint';sync();});btn(side,'Walkable collision',()=>{layer='collision';collision=false;tool='paint';sync();});
 const scroll=el('div',main);scroll.className='editor-map';const canvas=el('canvas',scroll);canvas.width=width*size;canvas.height=height*size;canvas.style.width=canvas.width*zoom+'px';canvas.style.touchAction='none';const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
 const info=el('p',main,'Select a tile to paint.');info.setAttribute('role','status');
 function sync(){for(const [id,b] of Object.entries(tools))b.setAttribute('aria-pressed',String(id===tool));for(const [id,b] of Object.entries(layerButtons))b.setAttribute('aria-pressed',String(id===layer));info.textContent=layer+' / '+tool+(layer==='collision'?' / '+(collision?'blocked':'walkable'):'');}
 function paint(){ctx.fillStyle='#394553';ctx.fillRect(0,0,canvas.width,canvas.height);drawTerrain(ctx,m,p.tilesets,images,0,0,0,visible);
 if(visible.collision)for(let y=0;y<height;y++)for(let x=0;x<width;x++){if(blockedTile(m,p.tilesets,x,y)){ctx.fillStyle='#e34b5260';ctx.fillRect(x*size,y*size,size,size);}}
 if(visible.events)for(const e of m.events){ctx.fillStyle=e.pass?'#6fc98a':'#e3b66d';ctx.fillRect(e.x*size+2,e.y*size+2,Math.max(4,size-4),Math.max(4,size-4));ctx.fillStyle='#151e2b';ctx.font='8px monospace';ctx.fillText(e.pass?'G':'E',e.x*size+4,e.y*size+10);}
 ctx.strokeStyle='#ffffff28';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=width;x++){ctx.moveTo(x*size+.5,0);ctx.lineTo(x*size+.5,height*size);}for(let y=0;y<=height;y++){ctx.moveTo(0,y*size+.5);ctx.lineTo(width*size,y*size+.5);}ctx.stroke();}
 function choose(spec,b){brush=spec;tool='paint';if(layer==='collision'||layer==='events')layer='background';for(const n of palette.querySelectorAll('button'))n.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');sync();}
 function tile(spec,label){const b=btn(palette,'',()=>choose(spec,b));b.title=label;b.setAttribute('aria-label',label);const c=el('canvas',b);c.width=c.height=32;const g=c.getContext('2d');g.imageSmoothingEnabled=false;const img=images[spec.image];if(img?.naturalWidth)g.drawImage(img,...spec.rect,0,0,32,32);return b;}
 function showPalette(){palette.replaceChildren();const set=p.tilesets.sets[sets.value];for(const [id,spec] of Object.entries({floor:set.floor,variant:set.variant,...set.tiles,...set.decorations}))if(spec)tile(spec,id);
 const img=images[atlasSelect.value];if(img?.naturalWidth)for(let y=0;y+size<=img.naturalHeight;y+=size)for(let x=0;x+size<=img.naturalWidth;x+=size)tile({image:atlasSelect.value,rect:[x,y,size,size]},atlasSelect.value+' '+x+','+y);}
 function selectSet(){atlasSelect.replaceChildren();const set=p.tilesets.sets[sets.value];const ids=[...new Set([set.floor?.image,...Object.values(set.tiles||{}).map(s=>s.image),...Object.keys(images)].filter(Boolean))];for(const id of ids)el('option',atlasSelect,id).value=id;showPalette();}
 sets.onchange=selectSet;atlasSelect.onchange=showPalette;for(const img of Object.values(images))img.onload=()=>{showPalette();paint();};selectSet();
 function grid(id){m.layers||={};return m.layers[id]||=Array.from({length:height},()=>Array(width).fill(null));}
 function quick(x,y){const d=el('dialog',body);d.className='map-quick';el('h3',d,'Quick actions · '+x+', '+y);const close=()=>{d.close();d.remove();paint();};btn(d,'Close',close);
 for(const id of ['background','objects','foreground','collision']){const value=m.layers?.[id]?.[y]?.[x];if(value!==null&&value!==undefined){el('h4',d,id);if(typeof value==='object')inspect(d,value);btn(d,'Clear '+id,()=>{checkpoint();grid(id)[y][x]=null;close();});}}
 for(const e of m.events.filter(e=>e.x===x&&e.y===y)){el('h4',d,e.sprite||'Event');inspect(d,e);btn(d,'Duplicate event',()=>{checkpoint();m.events.push(JSON.parse(JSON.stringify(e)));close();});btn(d,'Delete event',()=>{checkpoint();m.events.splice(m.events.indexOf(e),1);close();});}
 btn(d,'Add NPC / object',()=>{checkpoint();m.events.push({x,y,sprite:'npc',nodes:[{lines:['Hello.'],effects:[]}]});close();quick(x,y);});
 btn(d,'Add exit',()=>{checkpoint();m.events.push({x,y,pass:true,to:{map:Object.keys(p.world.maps)[0],x:1,y:1}});close();quick(x,y);});
 btn(d,'Set player spawn',()=>{checkpoint();p.scenario.spawn={map:Object.keys(p.world.maps).find(k=>p.world.maps[k]===m),x,y};close();});d.addEventListener('cancel',e=>{e.preventDefault();close();});d.showModal();}
 function cell(e){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)*canvas.width/r.width/size),Math.floor((e.clientY-r.top)*canvas.height/r.height/size)];}
 function apply(e){const [x,y]=cell(e);if(x<0||y<0||x>=width||y>=height||last===x+','+y)return;last=x+','+y;if(tool==='select'||layer==='events'){drag=false;quick(x,y);return;}if(layer==='collision')grid(layer)[y][x]=tool==='erase'?null:collision;else if(tool==='erase')grid(layer)[y][x]=null;else if(brush)grid(layer)[y][x]=JSON.parse(JSON.stringify(brush));paint();}
 canvas.onpointerdown=e=>{if(e.button!==0)return;checkpoint();drag=true;last='';canvas.setPointerCapture(e.pointerId);apply(e);};canvas.onpointermove=e=>{if(drag)apply(e);};canvas.onpointerup=canvas.onpointercancel=()=>{drag=false;};canvas.oncontextmenu=e=>{e.preventDefault();const [x,y]=cell(e);if(x>=0&&y>=0&&x<width&&y<height)quick(x,y);};sync();paint();
}
