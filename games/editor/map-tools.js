import {blockedTile} from '../engine/world.js';
import {protectedPositions,canMoveCollision,moveCollision} from './collision-model.js';
import {floodCells,layerValue,writeCell} from './map-model.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=structuredClone;
export function createMapTools({p,m,world,state,checkpoint,status,draw,setTool,showPalette,sync,quick}) {
  function currentValue(){
    if(state.layer==='terrain')return state.tool==='erase'?(Object.hasOwn(p.tilesets.tiles,'.')?'.':state.terrainBrush):state.terrainBrush;
    if(state.tool==='erase')return null;
    if(state.layer==='collision')return state.collision;
    return state.brush?{image:state.brush.image,rect:[...state.brush.rect]}:undefined;
  }
  function protectedCells(){
    const id=Object.keys(p.world.maps).find(id=>p.world.maps[id]===m);
    return protectedPositions(p,id,world);
  }
  function protectedCell(x,y){
    return protectedCells().has(x+','+y);
  }
  function applyCells(cells){
    const value=currentValue();if(value===undefined)return;
    const protectedSet=protectedCells();
    const changed=cells.filter(([x,y])=>!same(layerValue(m,state.layer,x,y),value) &&
      !(protectedSet.has(x+','+y) && ((state.layer==='collision' && (value===true || (value===null && p.tilesets.tiles[m.tiles[y][x]]?.solid))) ||
      (state.layer==='terrain' && m.layers?.collision?.[y]?.[x] !== false && p.tilesets.tiles[value]?.solid))));
    if(!changed.length)return;
    if(!state.stroke.saved){checkpoint();state.stroke.saved=true;}
    for(const [x,y] of changed)writeCell(m,state.layer,x,y,value);
    draw();
  }
  function pick(x,y){
    if(state.layer==='terrain')state.terrainBrush=m.tiles[y][x];
    else if(state.layer==='collision')state.collision=blockedTile(m,p.tilesets,x,y);
    else{
      const v=layerValue(m,state.layer,x,y);
      if(v)state.brush={...clone(v),label:'Picked tile'};
      else if(state.layer==='background'){
        const set=p.tilesets.sets[m.tileset],spec=set.tiles?.[m.tiles[y][x]]||((x*17+y*31)%7===0?set.variant:set.floor);
        if(spec)state.brush={...clone(spec),label:'Picked base tile'};
      }else {status.textContent='No painted tile on this layer.';return;}
    }
    setTool('brush');showPalette();sync();
  }
  function activate(pos){
    if(!pos)return;
    const [x,y]=pos;
    if (state.tool === 'moveCollision') {
      if (!state.collisionSource) {
        if (!blockedTile(m,p.tilesets,x,y)) { status.textContent = 'Choose a blocked source cell.'; return; }
        state.collisionSource = pos;
        status.textContent = 'Choose a walkable destination.';
      } else {
        if (!canMoveCollision(m,p.tilesets,state.collisionSource,pos,protectedCells(),blockedTile)) { status.textContent = 'Destination is blocked or protected.'; return; }
        checkpoint();
        moveCollision(m,state.collisionSource,pos);
        state.collisionSource = null;
        status.textContent = 'Collision moved; artwork unchanged.';
      }
      draw();
      return;
    }
    if(state.tool==='select'||state.layer==='events'){quick(x,y);return;}
    if(state.tool==='pick'){pick(x,y);return;}
    if(state.tool==='pan')return;
    state.stroke={saved:false,last:pos};
    if(state.tool==='fill'){applyCells(floodCells(m,state.layer,x,y));state.stroke=null;}
    else if(state.tool==='rect')state.rectangle=pos;
    else applyCells([pos]);
  }
  function endStroke(){
    if(state.stroke&&state.rectangle&&state.hover){
      const cells=[];
      for(let y=Math.min(state.rectangle[1],state.hover[1]);y<=Math.max(state.rectangle[1],state.hover[1]);y++)
        for(let x=Math.min(state.rectangle[0],state.hover[0]);x<=Math.max(state.rectangle[0],state.hover[0]);x++)cells.push([x,y]);
      applyCells(cells);
    }
    state.rectangle=null;state.stroke=null;draw();
  }

return {protectedCell,applyCells,activate,endStroke};
}
