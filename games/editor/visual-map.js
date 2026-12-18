import {renderMap} from './map-renderer.js';
import {createTilePalette} from './tile-palette.js';
import {createMapTools} from './map-tools.js';
import {bindMapInput} from './map-input.js';
import {createCellInspector} from './cell-inspector.js';
import {createElement,createButton,decorateButton} from './ui.js';

const LAYERS = [
  ['terrain','Base terrain','Engine terrain & legacy scenery'],
  ['background','Background','Decorative ground tiles'],
  ['objects','Objects','Props above the ground'],
  ['foreground','Foreground','Overhead details'],
  ['collision','Collision','Blocked / walkable overrides'],
  ['events','Events','NPCs, exits and interactions']
];
const make = createElement;
const button = (parent,label,action,title) => {
    const result = createButton(parent,label,action);
    if (title) result.title = title;
    return result;
};
const press = (b,on) => b.setAttribute('aria-pressed',String(on));

export function visualMap({body,p,m,world,base,checkpoint,status,undoEdit,redoEdit,view={}}){
  const size=p.tilesets.tileSize,w=m.tiles[0].length,h=m.tiles.length;
  let collisionSource = null, collisionDrag = null;
  let layer=view.layer||'background',tool=view.tool||'brush',setId=Object.hasOwn(p.tilesets.sets,view.setId)?view.setId:m.tileset,sheetId=null,source=view.source||'all';
  let brush=view.brush&&Object.hasOwn(p.tilesets.images,view.brush.image)?view.brush:null,terrainBrush=Object.hasOwn(p.tilesets.tiles,view.terrainBrush)?view.terrainBrush:Object.hasOwn(p.tilesets.tiles,'.')?'.':Object.keys(p.tilesets.tiles)[0];
  let collision=view.collision??true,zoom=view.zoom||2,showGrid=view.showGrid??true,hover=null,stroke=null,rectangle=null;
  const visible={background:true,objects:true,foreground:true,collision:false,events:true,...view.visible};
  const state={get layer(){return layer;},set layer(value){layer=value;},
    get tool(){return tool;},set tool(value){tool=value;},
    get setId(){return setId;},set setId(value){setId=value;},
    get source(){return source;},set source(value){source=value;},
    get sheetId(){return sheetId;},set sheetId(value){sheetId=value;},
    get brush(){return brush;},set brush(value){brush=value;},
    get terrainBrush(){return terrainBrush;},set terrainBrush(value){terrainBrush=value;},
    get collision(){return collision;},set collision(value){collision=value;},
    get collisionSource(){return collisionSource;},set collisionSource(value){collisionSource=value;},
    get collisionDrag(){return collisionDrag;},set collisionDrag(value){collisionDrag=value;},
    get stroke(){return stroke;},set stroke(value){stroke=value;},
    get rectangle(){return rectangle;},set rectangle(value){rectangle=value;},
    get hover(){return hover;},set hover(value){hover=value;},
    get zoom(){return zoom;},set zoom(value){zoom=value;}};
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
    decorateButton(expand,on?'Exit expanded view':'Expand');press(expand,on);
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
  const {updateSources,showPalette,entries,preview,setButtons,stride,selectedCanvas,selectedName,selectedDetail}=createTilePalette({sidebar,p,m,size,images,view,state,checkpoint,status,heading,setLayer,setTool,sync,draw});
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
    setZoom(Math.max(1,Math.floor((viewport.clientWidth-16)/(w*size))));
  }
  function draw(){renderMap({ctx,canvas,m,p,world,images,visible,size,w,h,collisionDrag,collisionSource,showGrid,hover,tool,rectangle,brush,layer,protectedCell});}
  const quick=createCellInspector({editor,canvas,m,p,world,checkpoint,draw});
  const {protectedCell,applyCells,activate,endStroke}=createMapTools({p,m,world,state,checkpoint,status,draw,setTool,showPalette,sync,quick});
  bindMapInput({canvas,viewport,editor,expand,coordLabel,w,h,size,state,m,p,draw,activate,applyCells,endStroke,quick,setTool,undoEdit,redoEdit});
  for(const [id,path] of Object.entries(p.tilesets.images)){
    const img=new Image();images[id]=img;
    img.onload=()=>{if(editor.isConnected){showPalette(true);draw();}};
    img.onerror=()=>{if(editor.isConnected)status.textContent='Unable to load atlas: '+id;};
    img.src=new URL(path,base).href;
  }
  const savedZoom=view.zoom,savedLeft=view.left||0,savedTop=view.top||0;
  updateSources();showPalette(true);setZoom(savedZoom||2);draw();
  if(view.expanded) {editor.classList.add('map-expanded');document.body.classList.add('rpg-map-expanded');decorateButton(expand,'Exit expanded view');press(expand,true);}
  requestAnimationFrame(()=>{if(editor.isConnected){if(!savedZoom)fit();viewport.scrollLeft=savedLeft;viewport.scrollTop=savedTop;}});
}
