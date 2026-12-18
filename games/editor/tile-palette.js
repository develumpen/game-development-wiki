import {createElement as make,createButton} from './ui.js';
const TILE_NAMES={'.':'Floor','#':'Wall','~':'Water',H:'House',T:'Tree'};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
const button=(parent,label,action,title)=>{const b=createButton(parent,label,action);if(title)b.title=title;return b;};
export function createTilePalette({sidebar,p,m,size,images,view,state,checkpoint,status,heading,setLayer,setTool,sync,draw}) {
  heading(sidebar,'Tilesets','Choose a set, then a tile.');
  const sets=make('div',sidebar,undefined,'map-set-list');
  const setButtons={};
  for(const id of Object.keys(p.tilesets.sets)){
    setButtons[id]=button(sets,id,()=>{state.setId=id;state.brush=null;state.source='all';updateSources();showPalette(true,false);sync();});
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
      state.source=loaded[0].id;state.brush=null;updateSources();showPalette(true,false);status.textContent=loaded.length+' PNG sheets imported';
    }catch(e){status.textContent='Import failed: '+e.message;}
  };
  const sourceBar=make('div',sidebar,undefined,'map-source');
  const sourceSelect=make('select',sourceBar);
  sourceSelect.setAttribute('aria-label','Tile source');
  sourceSelect.onchange=()=>{state.source=sourceSelect.value;state.sheetId=['defined','all'].includes(state.source)?null:state.source;stride.value=p.tilesets.sheetCells?.[state.sheetId]||size;state.brush=null;showPalette(true,false);sync();};
  const strideBar=make('label',sidebar,'Atlas cell size','map-stride');
  const stride=make('select',strideBar);
  for(const n of [...new Set([size,8,16,24,32,48,64,80,96,128])])make('option',stride,n+' px').value=n;
  stride.value=[...stride.options].some(o=>Number(o.value)===view.stride)?view.stride:size;
  stride.onchange=()=>{state.brush=null;showPalette(true,false);sync();};
  const paletteLabel=make('div',sidebar,'','map-palette-label');
  const palette=make('div',sidebar,undefined,'tile-palette');
  palette.setAttribute('aria-label','Available tiles');
  const selectedBox=make('div',sidebar,undefined,'map-selected');
  const selectedCanvas=make('canvas',selectedBox);
  selectedCanvas.width=selectedCanvas.height=40;
  const selectedText=make('div',selectedBox);
  const selectedName=make('strong',selectedText,'No tile selected');
  const selectedDetail=make('div',selectedText,'','map-muted');

  function referencedImages(){
    const set=p.tilesets.sets[state.setId];
    return [...new Set([set.floor,set.variant,...Object.values(set.tiles||{}),...Object.values(set.decorations||{})].filter(Boolean).map(s=>s.image))];
  }
  function updateSources(){
    const ids=referencedImages();
    sourceSelect.replaceChildren();
    make('option',sourceSelect,'All tiles in set').value='all';
    make('option',sourceSelect,'Defined tiles only').value='defined';
    for(const id of [...new Set([...ids,...Object.keys(p.tilesets.images)])])make('option',sourceSelect,(ids.includes(id)?'Atlas: ':'Other atlas: ')+id).value=id;
    if(![...sourceSelect.options].some(o=>o.value===state.source))state.source='all';
    sourceSelect.value=state.source;state.sheetId=['all','defined'].includes(state.source)?null:state.source;if(state.sheetId&&p.tilesets.sheetCells?.[state.sheetId])stride.value=p.tilesets.sheetCells[state.sheetId];
  }
  function entries(){
    const set=p.tilesets.sets[state.setId];
    if(state.layer==='terrain'){
      const active=p.tilesets.sets[m.tileset];
      return Object.keys(p.tilesets.tiles).map(code=>({label:TILE_NAMES[code]||code,spec:active.decorations?.[code]||active.tiles?.[code]||active.floor,code}));
    }
    const list=[];
    if(state.source==='defined'||state.source==='all'){
      list.push(...[
        {label:'Floor',spec:set.floor},{label:'Floor variant',spec:set.variant},
        ...Object.entries(set.tiles||{}).map(([code,spec])=>({label:TILE_NAMES[code]||code,spec})),
        ...Object.entries(set.decorations||{}).map(([code,spec])=>({label:TILE_NAMES[code]||code,spec}))
      ].filter(entry=>entry.spec));
    }
    if(state.source!=='defined')for(const id of state.source==='all'?referencedImages():[state.sheetId]){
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
    const terrain=state.layer==='terrain',list=entries();
    palette.classList.toggle('atlas-mode',!terrain&&state.source!=='defined');
    sourceBar.hidden=terrain;strideBar.hidden=terrain||state.source==='defined';
    sets.querySelectorAll('button').forEach(b=>b.disabled=terrain);
    paletteLabel.textContent=(terrain?'Terrain · '+m.tileset:state.source==='defined'?'Defined tiles':state.source==='all'?'All tiles':state.sheetId)+' · '+list.length+' tiles';
    if(!list.length){make('p',palette,state.source==='defined'?'No tiles defined.':'Loading atlas, or no complete cells.','map-muted');}
    if(auto&&!terrain&&list.length&&!state.brush)state.brush={...list[0].spec,label:list[0].label};
    if(!terrain&&state.source!=='defined'){
      for(const id of state.source==='all'?referencedImages():[state.sheetId]){
        const img=images[id];if(!img?.naturalWidth)continue;
        const n=state.source==='all'?(p.tilesets.sheetCells?.[id]||Number(stride.value)):Number(stride.value);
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
          if(state.brush?.image===id){g.strokeStyle='#fff';g.strokeRect(state.brush.rect[0]+.5,state.brush.rect[1]+.5,state.brush.rect[2]-1,state.brush.rect[3]-1);}
        }
        function choose(x,y){
          const rect=[x,y,Math.min(n,sheet.width-x),Math.min(n,sheet.height-y)];
          state.brush={image:id,rect,label:id+' · '+x+', '+y};
          if(state.layer==='collision'||state.layer==='events')setLayer('background');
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
        if(terrain)state.terrainBrush=entry.code;
        else {state.brush={...entry.spec,label:entry.label};if(state.layer==='collision'||state.layer==='events')setLayer('background');}
        setTool('brush');showPalette();sync();draw();
      },entry.label);
      b.setAttribute('aria-label',entry.label);
      const c=make('canvas',b);c.width=c.height=40;preview(c,entry.spec);
      const label=make('span',b,entry.raw?(state.source==='all'?entry.spec.image+' ':'')+entry.spec.rect[0]+','+entry.spec.rect[1]:entry.label);
      label.className='tile-caption';
      press(b,terrain?entry.code===state.terrainBrush:!!state.brush&&entry.spec.image===state.brush.image&&same(entry.spec.rect,state.brush.rect));
    }
    palette.scrollTop=oldScroll;sync();
  }

return {updateSources,showPalette,entries,preview,setButtons,stride,selectedCanvas,selectedName,selectedDetail};
}
