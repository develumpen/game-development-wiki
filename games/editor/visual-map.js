import {depthSort} from '../engine/rendering.js';
import {drawAnimatedSprite} from '../engine/animation.js';
import {studies, studyHasActor} from '../../examples/study-maps.js';
import { drawTerrain, blockedTile } from '../engine/world.js';
import { cellLine, floodCells, layerValue, writeCell } from './map-model.js';

const LAYERS = [
  ['terrain','Base terrain','Engine terrain & legacy scenery'],
  ['background','Background','Decorative ground tiles'],
  ['objects','Objects','Props above the ground'],
  ['foreground','Foreground','Overhead details'],
  ['collision','Collision','Blocked / walkable overrides'],
  ['events','Events','NPCs, exits and interactions']
];
const TILE_NAMES = {'.':'Floor','#':'Wall','~':'Water',H:'House',T:'Tree'};
const clone = value => JSON.parse(JSON.stringify(value));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const make = (tag,parent,text,cls) => {
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  parent.append(n);return n;
};
const button = (parent,text,fn,title) => {
  const b=make('button',parent,text);b.type='button';b.onclick=fn;
  if(title)b.title=title;return b;
};
const press = (b,on) => b.setAttribute('aria-pressed',String(on));
const isField = target => target.closest('input,textarea,select,button,[contenteditable],dialog');

export function visualMap({body,p,m,base,checkpoint,status,undoEdit,redoEdit,view={}}){
  const size=p.tilesets.tileSize,w=m.tiles[0].length,h=m.tiles.length;
  let collisionSource = null, collisionDrag = null;
  let layer=view.layer||'background',tool=view.tool||'brush',setId=Object.hasOwn(p.tilesets.sets,view.setId)?view.setId:m.tileset,sheetId=null,source=view.source||'all';
  let brush=view.brush&&Object.hasOwn(p.tilesets.images,view.brush.image)?view.brush:null,terrainBrush=Object.hasOwn(p.tilesets.tiles,view.terrainBrush)?view.terrainBrush:Object.hasOwn(p.tilesets.tiles,'.')?'.':Object.keys(p.tilesets.tiles)[0];
  let collision=view.collision??true,zoom=view.zoom||2,showGrid=view.showGrid??true,hover=null,stroke=null,rectangle=null;
  const visible={background:true,objects:true,foreground:true,collision:false,events:true,...view.visible};
  const images={};
  const editor=make('section',body,undefined,'map-studio');
  editor.setAttribute('aria-label','Visual map editor');
  const toolbar=make('div',editor,undefined,'map-toolbar');
  const toolButtons={};
  for(const [id,label,key] of [['brush','Brush','B'],['erase','Erase','E'],['fill','Fill','G'],['rect','Rectangle','R'],['pick','Pick tile','I'],['select','Inspect','V'],['pan','Pan','H'],['moveCollision','Move collision','M']]){
    toolButtons[id]=button(toolbar,label,()=>setTool(id),label+' ('+key+')');
  }
  const toolDivider=make('span',toolbar,undefined,'map-separator');
  toolDivider.setAttribute('aria-hidden','true');
  button(toolbar,'↶ Undo',()=>undoEdit(),'Undo (Ctrl/Cmd+Z)');
  button(toolbar,'↷ Redo',()=>redoEdit(),'Redo (Ctrl/Cmd+Shift+Z)');
  const gridButton=button(toolbar,'Grid',()=>{showGrid=!showGrid;sync();draw();});
  const expand=button(toolbar,'Expand',()=>{
    const on=editor.classList.toggle('map-expanded');view.expanded=on;
    expand.textContent=on?'Exit expanded view':'Expand';press(expand,on);
    document.body.classList.toggle('rpg-map-expanded',on);
    if(on)canvas.focus();
  });
  const work=make('div',editor,undefined,'map-workspace');
  const sidebar=make('aside',work,undefined,'map-sidebar');
  const main=make('div',work,undefined,'map-main');
  const right=make('aside',work,undefined,'map-layers');
  const heading=(parent,txt,sub)=>{
    make('h3',parent,txt);
    if(sub)make('p',parent,sub,'map-muted');
  };
  heading(sidebar,'Tilesets','Choose a set, then a tile.');
  const sets=make('div',sidebar,undefined,'map-set-list');
  const setButtons={};
  for(const id of Object.keys(p.tilesets.sets)){
    setButtons[id]=button(sets,id,()=>{setId=id;brush=null;source='all';updateSources();showPalette(true,false);sync();});
  }
  const upload=make('input',sidebar);upload.type='file';upload.multiple=true;upload.accept='image/png';upload.setAttribute('aria-label','Import PNG tilesets');
  upload.onchange=async()=>{
    try{
      const files=Array.from(upload.files);if(!files.length)return;
      const loaded=await Promise.all(files.map(async file=>{
        const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        const img=new Image();img.src=data;await img.decode();
        return {id:file.name.replace(/\.png$/i,'').replace(/[^a-zA-Z0-9_-]/g,'_'),data,img};
      }));
      checkpoint();p.tilesets.sheetCells||={};
      for(const {id,data,img} of loaded){
        p.tilesets.images[id]=data;images[id]=img;
        const n=/^Slime/i.test(id)?64:/^(Player|Skeleton)/i.test(id)?32:16;
        p.tilesets.sheetCells[id]=n;
      }
      source=loaded[0].id;brush=null;updateSources();showPalette(true,false);status.textContent=loaded.length+' PNG sheets imported';
    }catch(e){status.textContent='Import failed: '+e.message;}
  };
  const sourceBar=make('div',sidebar,undefined,'map-source');
  const sourceSelect=make('select',sourceBar);
  sourceSelect.setAttribute('aria-label','Tile source');
  sourceSelect.onchange=()=>{source=sourceSelect.value;sheetId=['defined','all'].includes(source)?null:source;stride.value=p.tilesets.sheetCells?.[sheetId]||size;brush=null;showPalette(true,false);sync();};
  const strideBar=make('label',sidebar,'Atlas cell size','map-stride');
  const stride=make('select',strideBar);
  for(const n of [...new Set([size,8,16,24,32,48,64,80,96,128])])make('option',stride,n+' px').value=n;
  stride.value=[...stride.options].some(o=>Number(o.value)===view.stride)?view.stride:size;
  stride.onchange=()=>{brush=null;showPalette(true,false);sync();};
  const paletteLabel=make('div',sidebar,'','map-palette-label');
  const palette=make('div',sidebar,undefined,'tile-palette');
  palette.setAttribute('aria-label','Available tiles');
  const selectedBox=make('div',sidebar,undefined,'map-selected');
  const selectedCanvas=make('canvas',selectedBox);
  selectedCanvas.width=selectedCanvas.height=40;
  const selectedText=make('div',selectedBox);
  const selectedName=make('strong',selectedText,'No tile selected');
  const selectedDetail=make('div',selectedText,'','map-muted');
  heading(right,'Layers','Select where to paint. Toggle visibility independently.');
  const rows={};
  for(const [id,label,desc] of LAYERS){
    const row=make('div',right,undefined,'layer-row');
    const b=button(row,label,()=>setLayer(id),desc);
    const eye=make('input',row);eye.type='checkbox';
    eye.setAttribute('aria-label','Show '+label);eye.title='Show '+label;
    if(id==='terrain'){eye.checked=true;eye.disabled=true;eye.title='Base terrain is shown with Background and Objects';}
    else {eye.checked=visible[id];eye.onchange=()=>{visible[id]=eye.checked;sync();draw();};}
    rows[id]={row,b,eye};
  }
  const collisionPanel=make('div',right,undefined,'map-collision');
  heading(collisionPanel,'Collision brush');
  const collisionButtons=[
    button(collisionPanel,'■ Blocked',()=>{collision=true;setTool('brush');}),
    button(collisionPanel,'□ Walkable',()=>{collision=false;setTool('brush');})
  ];
  const layerHelp=make('p',right,'','map-layer-help');
  const eventLegend=make('p',right,'E · Event   G · Exit   S · Spawn','map-muted');
  const canvasHeader=make('div',main,undefined,'map-canvas-header');
  const mapTitle=make('div',canvasHeader);
  make('strong',mapTitle,m.name||'Map');
  make('div',mapTitle,w+' × '+h+' tiles · '+size+' px per tile','map-muted');
  const zoomBar=make('div',canvasHeader,undefined,'map-zoom');
  button(zoomBar,'−',()=>setZoom(zoom-1),'Zoom out');
  const zoomLabel=make('span',zoomBar,'2×');
  button(zoomBar,'+',()=>setZoom(zoom+1),'Zoom in');
  button(zoomBar,'Fit',fit,'Fit map at an integer zoom');
  const viewport=make('div',main,undefined,'editor-map');
  viewport.tabIndex=0;viewport.setAttribute('aria-label','Scrollable map viewport');
  viewport.addEventListener('scroll',()=>{view.left=viewport.scrollLeft;view.top=viewport.scrollTop;});
  const canvas=make('canvas',viewport);
  canvas.width=w*size;canvas.height=h*size;canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Map canvas. Arrow keys move the cursor; Enter paints or inspects.');
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  const footer=make('div',main,undefined,'map-footer');
  const modeLabel=make('span',footer,'');
  const coordLabel=make('span',footer,'—');
  make('p',main,'Drag to paint · Pan to navigate · Right-click or Inspect to edit cell properties.','map-hint');
  function referencedImages(){
    const set=p.tilesets.sets[setId];
    return [...new Set([set.floor,set.variant,...Object.values(set.tiles||{}),...Object.values(set.decorations||{})].filter(Boolean).map(s=>s.image))];
  }
  function updateSources(){
    const ids=referencedImages();
    sourceSelect.replaceChildren();
    make('option',sourceSelect,'All tiles in set').value='all';
    make('option',sourceSelect,'Defined tiles only').value='defined';
    for(const id of [...new Set([...ids,...Object.keys(p.tilesets.images)])])make('option',sourceSelect,(ids.includes(id)?'Atlas: ':'Other atlas: ')+id).value=id;
    if(![...sourceSelect.options].some(o=>o.value===source))source='all';
    sourceSelect.value=source;sheetId=['all','defined'].includes(source)?null:source;if(sheetId&&p.tilesets.sheetCells?.[sheetId])stride.value=p.tilesets.sheetCells[sheetId];
  }
  function entries(){
    const set=p.tilesets.sets[setId];
    if(layer==='terrain'){
      const active=p.tilesets.sets[m.tileset];
      return Object.keys(p.tilesets.tiles).map(code=>({label:TILE_NAMES[code]||code,spec:active.decorations?.[code]||active.tiles?.[code]||active.floor,code}));
    }
    const list=[];
    if(source==='defined'||source==='all'){
      list.push(...[
        {label:'Floor',spec:set.floor},{label:'Floor variant',spec:set.variant},
        ...Object.entries(set.tiles||{}).map(([code,spec])=>({label:TILE_NAMES[code]||code,spec})),
        ...Object.entries(set.decorations||{}).map(([code,spec])=>({label:TILE_NAMES[code]||code,spec}))
      ].filter(entry=>entry.spec));
    }
    if(source!=='defined')for(const id of source==='all'?referencedImages():[sheetId]){
      const img=images[id],n=Number(stride.value);
      if(img?.naturalWidth)for(let y=0;y+n<=img.naturalHeight;y+=n)for(let x=0;x+n<=img.naturalWidth;x+=n){
        const spec={image:id,rect:[x,y,n,n]};
        if(!list.some(e=>e.spec.image===id&&same(e.spec.rect,spec.rect)))list.push({label:id+' · '+x+', '+y,spec,raw:true});
      }
    }
    return list;
  }
  function preview(c,spec){
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.clearRect(0,0,c.width,c.height);
    const img=images[spec?.image];if(!img?.complete||!img.naturalWidth)return;
    const [x,y,sw,sh]=spec.rect;
    const scale=Math.min(c.width/sw,c.height/sh),dw=Math.max(1,Math.floor(sw*scale)),dh=Math.max(1,Math.floor(sh*scale));
    g.drawImage(img,x,y,sw,sh,Math.floor((c.width-dw)/2),Math.floor((c.height-dh)/2),dw,dh);
  }
  function showPalette(auto=false,preserveScroll=true){
    const oldScroll=preserveScroll?palette.scrollTop:0;palette.replaceChildren();
    const terrain=layer==='terrain',list=entries();
    palette.classList.toggle('atlas-mode',!terrain&&source!=='defined');
    sourceBar.hidden=terrain;strideBar.hidden=terrain||source==='defined';
    sets.querySelectorAll('button').forEach(b=>b.disabled=terrain);
    paletteLabel.textContent=(terrain?'Terrain · '+m.tileset:source==='defined'?'Defined tiles':source==='all'?'All tiles':sheetId)+' · '+list.length+' tiles';
    if(!list.length){make('p',palette,source==='defined'?'No tiles defined.':'Loading atlas, or no complete cells.','map-muted');}
    if(auto&&!terrain&&list.length&&!brush)brush={...list[0].spec,label:list[0].label};
    if(!terrain&&source!=='defined'){
      for(const id of source==='all'?referencedImages():[sheetId]){
        const img=images[id];if(!img?.naturalWidth)continue;
        const n=source==='all'?(p.tilesets.sheetCells?.[id]||Number(stride.value)):Number(stride.value);
        make('div',palette,id+' · '+img.naturalWidth+' × '+img.naturalHeight,'atlas-title');
        const sheet=make('canvas',palette,undefined,'atlas-sheet');
        sheet.width=img.naturalWidth;sheet.height=img.naturalHeight;
        const scale=Math.max(1,Math.min(4,Math.floor(180/img.naturalWidth)));
        sheet.style.width=img.naturalWidth*scale+'px';sheet.style.height=img.naturalHeight*scale+'px';
        sheet.tabIndex=0;sheet.setAttribute('aria-label',id+' atlas; click or use arrows and Enter to select a tile');
        const g=sheet.getContext('2d');let cursor=[0,0];
        function repaint(){
          g.clearRect(0,0,sheet.width,sheet.height);g.imageSmoothingEnabled=false;g.drawImage(img,0,0);
          g.strokeStyle='#ffffff40';g.lineWidth=1;g.beginPath();
          for(let x=n;x<sheet.width;x+=n){g.moveTo(x+.5,0);g.lineTo(x+.5,sheet.height);}
          for(let y=n;y<sheet.height;y+=n){g.moveTo(0,y+.5);g.lineTo(sheet.width,y+.5);}g.stroke();
          if(brush?.image===id){g.strokeStyle='#fff';g.strokeRect(brush.rect[0]+.5,brush.rect[1]+.5,brush.rect[2]-1,brush.rect[3]-1);}
        }
        function choose(x,y){
          const rect=[x,y,Math.min(n,sheet.width-x),Math.min(n,sheet.height-y)];
          brush={image:id,rect,label:id+' · '+x+', '+y};
          if(layer==='collision'||layer==='events')setLayer('background');
          setTool('brush');showPalette();sync();draw();
        }
        sheet.onclick=e=>{const r=sheet.getBoundingClientRect();choose(Math.floor((e.clientX-r.left)*sheet.width/r.width/n)*n,Math.floor((e.clientY-r.top)*sheet.height/r.height/n)*n);};
        sheet.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(...cursor);return;}
          const delta={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key];if(!delta)return;e.preventDefault();e.stopPropagation();
          cursor=[Math.max(0,Math.min(Math.floor((sheet.width-1)/n)*n,cursor[0]+delta[0])),Math.max(0,Math.min(Math.floor((sheet.height-1)/n)*n,cursor[1]+delta[1]))];repaint();g.strokeStyle='#ffda64';g.strokeRect(cursor[0]+.5,cursor[1]+.5,Math.min(n,sheet.width-cursor[0])-1,Math.min(n,sheet.height-cursor[1])-1);
        };repaint();
      }
      palette.scrollTop=oldScroll;sync();return;
    }
    for(const entry of list){
      const b=button(palette,'',()=>{
        if(terrain)terrainBrush=entry.code;
        else {brush={...entry.spec,label:entry.label};if(layer==='collision'||layer==='events')setLayer('background');}
        setTool('brush');showPalette();sync();draw();
      },entry.label);
      b.setAttribute('aria-label',entry.label);
      const c=make('canvas',b);c.width=c.height=40;preview(c,entry.spec);
      const label=make('span',b,entry.raw?(source==='all'?entry.spec.image+' ':'')+entry.spec.rect[0]+','+entry.spec.rect[1]:entry.label);
      label.className='tile-caption';
      press(b,terrain?entry.code===terrainBrush:!!brush&&entry.spec.image===brush.image&&same(entry.spec.rect,brush.rect));
    }
    palette.scrollTop=oldScroll;sync();
  }
  function setLayer(id){
    collisionSource = null;
    if (tool === 'moveCollision' && id !== 'collision') tool = 'brush';
    layer=id;hover=null;
    if(id!=='terrain'){visible[id]=true;rows[id].eye.checked=true;}
    else {visible.background=visible.objects=true;rows.background.eye.checked=rows.objects.eye.checked=true;}
    if(id==='events')tool='select';
    else if(tool==='select'||(id==='collision'&&tool==='pick'))tool='brush';
    showPalette(true);sync();draw();
  }
  function setTool(id){
    collisionSource = null;
    if (id === 'moveCollision' && layer !== 'collision') setLayer('collision');
    if(layer==='events'&&!['select','pan'].includes(id))setLayer('background');
    tool=id;rectangle=null;sync();draw();
  }
  function sync(){
    for(const [id,b] of Object.entries(toolButtons))press(b,id===tool);
    for(const [id,b] of Object.entries(setButtons))press(b,id===(layer==='terrain'?m.tileset:setId));
    for(const [id,r] of Object.entries(rows)){press(r.b,id===layer);r.row.classList.toggle('active-layer',id===layer);}
    press(gridButton,showGrid);press(collisionButtons[0],collision);press(collisionButtons[1],!collision);
    collisionPanel.hidden=layer!=='collision';eventLegend.hidden=!visible.events;
    layerHelp.textContent={
      terrain:'Changes the underlying engine tile, including default collision and minimap color.',
      background:'Paints over base ground. Erase reveals the original terrain. Collision is unchanged.',
      objects:'Paints a transparent prop layer above base scenery. Collision is unchanged.',
      foreground:'Paints the top terrain layer. Collision is unchanged.',
      collision:'Red = blocked. Green = explicitly walkable. Erase restores terrain defaults.',
      events:'Click a cell to create or edit NPCs, exits and the player spawn.'
    }[layer];
    const entry=layer==='terrain'?entries().find(e=>e.code===terrainBrush):null;
    const spec=entry?.spec||brush;
    preview(selectedCanvas,layer==='collision'||layer==='events'?null:spec);
    selectedName.textContent=layer==='collision'?(collision?'Blocked':'Walkable'):layer==='events'?'Inspect events':entry?.label||brush?.label||'No tile selected';
    selectedDetail.textContent=layer==='collision'?'Collision override':layer==='events'?'Click a map cell':spec?spec.image+' · '+spec.rect.join(', '):'Choose a tile above';
    modeLabel.textContent=LAYERS.find(l=>l[0]===layer)[1]+' / '+toolButtons[tool].textContent;
    canvas.dataset.tool=tool;
    Object.assign(view,{layer,tool,setId,source,brush,terrainBrush,collision,zoom,showGrid,visible:{...visible},stride:Number(stride.value)});
  }
  function setZoom(n){
    zoom=Math.min(8,Math.max(1,Math.floor(n)));
    canvas.style.width=w*size*zoom+'px';canvas.style.height=h*size*zoom+'px';
    zoomLabel.textContent=zoom+'×';view.zoom=zoom;
  }
  function fit(){
    const scale=Math.max(.1,Math.min(8,(viewport.clientWidth-16)/(w*size)));zoom=scale;canvas.style.width=w*size*scale+'px';canvas.style.height=h*size*scale+'px';zoomLabel.textContent='Fit';view.zoom=scale;
  }
  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#283039';ctx.fillRect(0,0,canvas.width,canvas.height);
    drawTerrain(ctx,m,p.tilesets,images,0,0,0,{...visible,objects:false,foreground:false});
    const queue=[];
    drawTerrain(ctx,m,p.tilesets,images,0,0,0,{...visible,background:false,foreground:false},null,queue);
    if(visible.events){
      const actors=m.events.filter(e=>e.sprite).slice();
      const spawn=p.scenario.spawn;
      if(p.world.maps[spawn?.map]===m&&(!studies[p.id]||studyHasActor(studies[p.id])))actors.push({...spawn,sprite:'back'});
      for(const actor of actors)queue.push({depth:(actor.y+1)*size,draw:()=>drawAnimatedSprite(ctx,p.presentation.animations?.[actor.sprite],images,(actor.x+.5)*size,(actor.y+1)*size,0)});
    }
    for(const item of depthSort(queue))item.draw();
    drawTerrain(ctx,m,p.tilesets,images,0,0,0,{...visible,background:false,objects:false});
    if(visible.collision)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const override=m.layers?.collision?.[y]?.[x];
      if(blockedTile(m,p.tilesets,x,y)||override===false){
        ctx.fillStyle=override===false?'#38c68b80':'#e64c5980';ctx.fillRect(x*size,y*size,size,size);
        ctx.strokeStyle=override===false?'#8effc6':'#ff8b95';ctx.strokeRect(x*size+.5,y*size+.5,size-1,size-1);
      }
    }
    if(visible.events){
      const marker=(x,y,label,color)=>{
        ctx.fillStyle=color;ctx.fillRect(x*size+2,y*size+2,size-4,size-4);
        ctx.fillStyle='#18212a';ctx.font=Math.max(6,Math.floor(size*.55))+'px monospace';
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x*size+size/2,y*size+size/2);
      };
      for(const e of m.events)marker(e.x,e.y,e.pass?'G':'E',e.pass?'#73d6af':'#f1c56b');
      const spawn=p.scenario.spawn;if(p.world.maps[spawn?.map]===m)marker(spawn.x,spawn.y,'S','#a3c9ff');
    }
    if (collisionDrag?.target) {
      const [x,y]=collisionDrag.target;
      ctx.fillStyle=blockedTile(m,p.tilesets,x,y)||protectedCell(x,y)?'#ff202070':'#31d9a080';
      ctx.fillRect(x*size,y*size,size,size);
    }
    if (collisionSource) {
      ctx.strokeStyle = '#ffdf66';
      ctx.lineWidth = 2;
      ctx.strokeRect(collisionSource[0]*size+1,collisionSource[1]*size+1,size-2,size-2);
      ctx.lineWidth = 1;
    }
    if(showGrid){
      ctx.strokeStyle='#ffffff30';ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<=w;x++){ctx.moveTo(x*size+.5,0);ctx.lineTo(x*size+.5,h*size);}
      for(let y=0;y<=h;y++){ctx.moveTo(0,y*size+.5);ctx.lineTo(w*size,y*size+.5);}
      ctx.stroke();
    }
    if(hover&&tool!=='pan'){
      const [x,y]=hover;const b=tool==='rect'&&rectangle?rectangle:[x,y];
      if(tool==='brush'&&brush&&['background','objects','foreground'].includes(layer)){
        const img=images[brush.image];if(img?.complete&&img.naturalWidth){ctx.globalAlpha=.65;ctx.drawImage(img,...brush.rect,x*size,y*size,size,size);ctx.globalAlpha=1;}
      }
      ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(Math.min(x,b[0])*size+.5,Math.min(y,b[1])*size+.5,(Math.abs(x-b[0])+1)*size-1,(Math.abs(y-b[1])+1)*size-1);
    }
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)*w/r.width),y=Math.floor((e.clientY-r.top)*h/r.height);
    return x>=0&&y>=0&&x<w&&y<h?[x,y]:null;
  }
  function currentValue(){
    if(layer==='terrain')return tool==='erase'?(Object.hasOwn(p.tilesets.tiles,'.')?'.':terrainBrush):terrainBrush;
    if(tool==='erase')return null;
    if(layer==='collision')return collision;
    return brush?{image:brush.image,rect:[...brush.rect]}:undefined;
  }
  function protectedCell(x, y) {
    const mapId = Object.keys(p.world.maps).find(id => p.world.maps[id] === m);
    const spawn = p.scenario.spawn;
    return (spawn?.map === mapId && spawn.x === x && spawn.y === y) ||
        m.events.some(event => event.pass && event.x === x && event.y === y) ||
        Object.values(p.world.maps).some(map => map.events.some(event =>
            event.to?.map === mapId && event.to.x === x && event.to.y === y));
  }
  function applyCells(cells){
    const value=currentValue();if(value===undefined)return;
    const changed=cells.filter(([x,y])=>!same(layerValue(m,layer,x,y),value) &&
      !(protectedCell(x,y) && ((layer==='collision' && (value===true || (value===null && p.tilesets.tiles[m.tiles[y][x]]?.solid))) ||
      (layer==='terrain' && m.layers?.collision?.[y]?.[x] !== false && p.tilesets.tiles[value]?.solid))));
    if(!changed.length)return;
    if(!stroke.saved){checkpoint();stroke.saved=true;}
    for(const [x,y] of changed)writeCell(m,layer,x,y,value);
    draw();
  }
  function pick(x,y){
    if(layer==='terrain')terrainBrush=m.tiles[y][x];
    else if(layer==='collision')collision=blockedTile(m,p.tilesets,x,y);
    else{
      const v=layerValue(m,layer,x,y);
      if(v)brush={...clone(v),label:'Picked tile'};
      else if(layer==='background'){
        const set=p.tilesets.sets[m.tileset],spec=set.tiles?.[m.tiles[y][x]]||((x*17+y*31)%7===0?set.variant:set.floor);
        if(spec)brush={...clone(spec),label:'Picked base tile'};
      }else {status.textContent='No painted tile on this layer.';return;}
    }
    setTool('brush');showPalette();sync();
  }
  function activate(pos){
    if(!pos)return;
    const [x,y]=pos;
    if (tool === 'moveCollision') {
      if (!collisionSource) {
        if (!blockedTile(m,p.tilesets,x,y)) { status.textContent = 'Choose a blocked source cell.'; return; }
        collisionSource = pos;
        status.textContent = 'Choose a walkable destination.';
      } else {
        if (blockedTile(m,p.tilesets,x,y) || protectedCell(x,y)) { status.textContent = 'Destination is blocked or protected.'; return; }
        checkpoint();
        writeCell(m,'collision',...collisionSource,false);
        writeCell(m,'collision',x,y,true);
        collisionSource = null;
        status.textContent = 'Collision moved; artwork unchanged.';
      }
      draw();
      return;
    }
    if(tool==='select'||layer==='events'){quick(x,y);return;}
    if(tool==='pick'){pick(x,y);return;}
    if(tool==='pan')return;
    stroke={saved:false,last:pos};
    if(tool==='fill'){applyCells(floodCells(m,layer,x,y));stroke=null;}
    else if(tool==='rect')rectangle=pos;
    else applyCells([pos]);
  }
  function endStroke(){
    if(stroke&&rectangle&&hover){
      const cells=[];
      for(let y=Math.min(rectangle[1],hover[1]);y<=Math.max(rectangle[1],hover[1]);y++)
        for(let x=Math.min(rectangle[0],hover[0]);x<=Math.max(rectangle[0],hover[0]);x++)cells.push([x,y]);
      applyCells(cells);
    }
    rectangle=null;stroke=null;draw();
  }
  function updateHover(pos){
    hover=pos;coordLabel.textContent=pos?'X '+pos[0]+' · Y '+pos[1]:'—';draw();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0&&e.button!==1)return;
    e.preventDefault();canvas.focus({preventScroll:true});
    if(tool==='pan'||e.button===1){stroke={pan:true,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};canvas.setPointerCapture(e.pointerId);return;}
    updateHover(point(e));
    if(tool==='moveCollision'&&hover&&!collisionSource&&blockedTile(m,p.tilesets,...hover)){
      collisionSource=hover;collisionDrag={source:hover,target:hover,id:e.pointerId};canvas.setPointerCapture(e.pointerId);draw();return;
    }
    activate(hover);
    if(stroke)canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(collisionDrag?.id===e.pointerId){collisionDrag.target=point(e);draw();return;}
    if(stroke?.pan){viewport.scrollLeft=stroke.left+stroke.x-e.clientX;viewport.scrollTop=stroke.top+stroke.y-e.clientY;return;}
    const pos=point(e);
    if(!pos){if(stroke&&!rectangle)stroke.last=null;return;}
    updateHover(pos);
    if(stroke&&!rectangle){applyCells(stroke.last?cellLine(stroke.last,pos):[pos]);stroke.last=pos;}
  };
  canvas.onpointerup=e=>{
    if(collisionDrag?.id===e.pointerId){
      const {source}=collisionDrag,target=point(e);collisionDrag=null;
      if(target&&!same(source,target)){activate(target);collisionSource=null;}
      else if(!target)collisionSource=null;
      draw();return;
    }
    endStroke();
  };
  canvas.onpointercancel=()=>{stroke=null;rectangle=null;collisionDrag=null;collisionSource=null;draw();};
  canvas.onlostpointercapture=()=>{stroke=null;rectangle=null;if(collisionDrag){collisionDrag=null;collisionSource=null;}draw();};
  canvas.onpointerleave=()=>{if(!stroke)updateHover(null);};
  canvas.oncontextmenu=e=>{e.preventDefault();const pos=point(e);if(pos)quick(...pos);};
  canvas.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();const [x,y]=hover||[0,0];
      updateHover([Math.max(0,Math.min(w-1,x+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0))),Math.max(0,Math.min(h-1,y+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)))]);
      viewport.scrollLeft=Math.max(0,Math.min(hover[0]*size*zoom,Math.max(viewport.scrollLeft,(hover[0]+1)*size*zoom-viewport.clientWidth)));
      viewport.scrollTop=Math.max(0,Math.min(hover[1]*size*zoom,Math.max(viewport.scrollTop,(hover[1]+1)*size*zoom-viewport.clientHeight)));
    }else if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(hover||[0,0]);endStroke();}
  };
  editor.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&editor.classList.contains('map-expanded')&&!e.target.closest('dialog')){expand.click();return;}
    if(isField(e.target))return;
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();e.shiftKey?redoEdit():undoEdit();return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const shortcut={b:'brush',e:'erase',g:'fill',r:'rect',i:'pick',v:'select',h:'pan',m:'moveCollision'}[key];
    if(shortcut){e.preventDefault();setTool(shortcut);}
  });
  function quick(x,y){
    const d=make('dialog',editor,undefined,'map-quick');
    const header=make('div',d,undefined,'map-canvas-header');
    make('h3',header,'Cell '+x+', '+y);
    button(header,'Close',()=>d.close());
    d.addEventListener('close',()=>{d.remove();draw();canvas.focus({preventScroll:true});},{once:true});
    const error=make('p',d,'','map-muted');error.setAttribute('role','status');
    make('p',d,'Base: '+(TILE_NAMES[m.tiles[y][x]]||m.tiles[y][x])+' · '+(blockedTile(m,p.tilesets,x,y)?'Blocked':'Walkable'));
    for(const id of ['background','objects','foreground','collision']){
      const value=layerValue(m,id,x,y);const line=make('div',d,undefined,'map-property');
      make('strong',line,id);make('span',line,value===null?'Inherited / empty':typeof value==='boolean'?(value?'Blocked':'Walkable'):value.image+' · '+value.rect.join(', '));
      if(value!==null)button(line,'Clear',()=>{checkpoint();writeCell(m,id,x,y,null);d.close();quick(x,y);});
    }
    for(const event of m.events.filter(ev=>ev.x===x&&ev.y===y)){
      const box=make('details',d);box.open=true;make('summary',box,event.pass?'Exit':event.sprite||'Event');
      const input=make('textarea',box);input.rows=8;input.value=JSON.stringify(event,null,2);input.setAttribute('aria-label','Event properties JSON');
      const actions=make('div',box,undefined,'editor-bar');
      button(actions,'Apply properties',()=>{
        try{const v=JSON.parse(input.value);if(!v||Array.isArray(v)||typeof v!=='object'||!Number.isInteger(v.x)||!Number.isInteger(v.y)||!m.tiles[v.y]?.[v.x])throw Error('Event needs valid x and y coordinates.');
          checkpoint();m.events[m.events.indexOf(event)]=v;d.close();
        }catch(e){error.textContent=e.message;}
      });
      button(actions,'Delete event',()=>{checkpoint();m.events.splice(m.events.indexOf(event),1);d.close();quick(x,y);});
      button(actions,'Duplicate event',()=>{checkpoint();m.events.push(clone(event));d.close();quick(x,y);});
    }
    const actions=make('div',d,undefined,'editor-bar');
    button(actions,'Add NPC / object',()=>{checkpoint();m.events.push({x,y,sprite:'npc',nodes:[{lines:['Hello.'],effects:[]}]});d.close();quick(x,y);});
    button(actions,'Add exit',()=>{
      const target=Object.entries(p.world.maps).find(([id,map])=>id!==Object.keys(p.world.maps).find(k=>p.world.maps[k]===m))||Object.entries(p.world.maps)[0];
      let dest;for(let yy=0;yy<target[1].tiles.length&&!dest;yy++)for(let xx=0;xx<target[1].tiles[yy].length;xx++)if(!blockedTile(target[1],p.tilesets,xx,yy)){dest={map:target[0],x:xx,y:yy};break;}
      if(!dest){error.textContent='No walkable destination in target map.';return;}
      checkpoint();m.events.push({x,y,pass:true,to:dest});d.close();quick(x,y);
    });
    button(actions,'Set player spawn',()=>{
      if(blockedTile(m,p.tilesets,x,y)){error.textContent='Spawn must be on a walkable tile.';return;}
      checkpoint();p.scenario.spawn={map:Object.keys(p.world.maps).find(k=>p.world.maps[k]===m),x,y};d.close();
    });
    d.showModal();
  }
  for(const [id,path] of Object.entries(p.tilesets.images)){
    const img=new Image();images[id]=img;
    img.onload=()=>{if(editor.isConnected){showPalette(true);draw();}};
    img.onerror=()=>{if(editor.isConnected)status.textContent='Unable to load atlas: '+id;};
    img.src=new URL(path,base).href;
  }
  const savedZoom=view.zoom,savedLeft=view.left||0,savedTop=view.top||0;
  updateSources();showPalette(true);setZoom(savedZoom||2);draw();
  if(view.expanded) {editor.classList.add('map-expanded');document.body.classList.add('rpg-map-expanded');expand.textContent='Exit expanded view';press(expand,true);}
  requestAnimationFrame(()=>{if(editor.isConnected){if(!savedZoom)fit();viewport.scrollLeft=savedLeft;viewport.scrollTop=savedTop;}});
}
