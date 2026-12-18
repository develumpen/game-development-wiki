import {tileBounds,intersects} from './rendering.js';
export function blockedTile(map,tileset,x,y){const t=map.tiles[y]?.[x];if(!t)return true;const override=map.layers?.collision?.[y]?.[x];return override===true||override===false?override:!!tileset.tiles[t]?.solid;}
/* JSON map and tileset contract. No game-specific identifiers. */
export function compileWorld(world,tileset){
 if(world.version!==1||tileset.version!==1||!Number.isInteger(tileset.tileSize)||tileset.tileSize<1)throw Error('Unsupported map format');
 const maps=world.maps,worldLayout={},solid=Object.keys(tileset.tiles).filter(k=>tileset.tiles[k].solid);
 for(const [id,m] of Object.entries(maps)){
 if(!m.tiles?.length||!m.tiles[0].length||!tileset.sets[m.tileset]||!Number.isFinite(m.world?.x)||!Number.isFinite(m.world?.y))throw Error('Invalid map '+id);
 if(m.tiles.some(row=>row.length!==m.tiles[0].length||[...row].some(t=>!Object.hasOwn(tileset.tiles,t))))throw Error('Invalid tiles in '+id);
 for(const layer of ['background','objects','foreground','collision']){const grid=m.layers?.[layer];if(!grid)continue;if(!Array.isArray(grid)||grid.length!==m.tiles.length||grid.some(row=>!Array.isArray(row)||row.length!==m.tiles[0].length))throw Error('Invalid layer '+id+'/'+layer);for(const row of grid)for(const cell of row)if(cell!==null&&(layer==='collision'?typeof cell!=='boolean':!cell.rect||cell.rect.length!==4||!cell.rect.every(Number.isInteger)||cell.rect.some(n=>n<0)||!cell.rect[2]||!cell.rect[3]||!Object.hasOwn(tileset.images,cell.image)))throw Error('Invalid layer cell '+id+'/'+layer);}
 worldLayout[id]=m.world;
 for(const ev of m.events){if(!Number.isInteger(ev.x)||!Number.isInteger(ev.y)||!m.tiles[ev.y]?.[ev.x])throw Error('Invalid event '+id);if(ev.to&&(!maps[ev.to.map]?.tiles[ev.to.y]?.[ev.to.x]||blockedTile(maps[ev.to.map],tileset,ev.to.x,ev.to.y)))throw Error('Invalid gate '+id);}
 }
 return {maps,worldLayout,solid,tileset};
}
export async function loadWorld(worldURL,tilesetURL){
 const read=async url=>{const res=await fetch(url);if(!res.ok)throw Error('Cannot load '+url);return res.json();};
 return compileWorld(...await Promise.all([read(worldURL),read(tilesetURL)]));
}
export function drawTerrain(ctx,map,tileset,images,cx,cy,top=0,visible={},viewport=null,objectQueue=null){
 const size=tileset.tileSize,set=tileset.sets[map.tileset];
 const view=viewport||{x:cx,y:cy,w:map.tiles[0].length*size,h:map.tiles.length*size};
 const bounds=tileBounds(view,size,map.tiles[0].length,map.tiles.length);
 const cells=fn=>{for(let j=bounds.y0;j<bounds.y1;j++)for(let i=bounds.x0;i<bounds.x1;i++)fn(map.tiles[j][i],i,j);};
 const draw=(spec,x,y,w=size,h=size)=>{const img=images[spec.image];if(img?.complete&&img.naturalWidth)ctx.drawImage(img,...spec.rect,x,y,w,h);};
 if(visible.background!==false)cells((t,i,j)=>{
 const x=i*size-cx,y=j*size+top-cy;
 draw(set.floor,x,y);
 const connected=set.connected?.[t];
 if(connected){
  const same=(a,b)=>map.tiles[b]?.[a]===t;
  const l=same(i-1,j),r=same(i+1,j),u=same(i,j-1),d=same(i,j+1);
  // Three-by-three outer edge atlas. Narrow runs retain their opaque middle.
  const col=!l&&r?0:l&&!r?2:1,rowIndex=!u&&d?0:u&&!d?2:1;
  if(col===1&&rowIndex===1)draw(set.tiles[t],x,y);
  else draw({image:connected.image,rect:[col*size,rowIndex*size,size,size]},x,y);
 }else if(set.tiles[t])draw(set.tiles[t],x,y);
 else if(t==='.'&&set.floorDetails?.length&&(i*17+j*31)%19===0)draw(set.floorDetails[(i+j)%set.floorDetails.length],x,y);
 });
 if(visible.background!==false)cells((t,i,j)=>{const spec=map.layers?.background?.[j]?.[i];if(spec)draw(spec,i*size-cx,j*size+top-cy);});
 if(visible.objects!==false){
 // Expand candidate bounds by the largest decoration reach, then test exact rectangles.
 const specs=Object.values(set.decorations||{}),pad=Math.ceil(Math.max(0,...specs.map(s=>Math.max(...(s.offset||[0,0]).map(Math.abs),s.rect[2]+Math.abs(s.offset?.[0]||0),s.rect[3]+Math.abs(s.offset?.[1]||0))))/size);
 const b=tileBounds(view,size,map.tiles[0].length,map.tiles.length,pad);
 const emit=(spec,i,j,ox=0,oy=0,width=size,height=size)=>{const x=i*size+ox,y=j*size+oy;if(!intersects({x,y,w:width,h:height},view))return;const item={depth:y+height,draw:()=>draw(spec,x-cx,y+top-cy,width,height)};if(objectQueue)objectQueue.push(item);else item.draw();};
 for(let j=b.y0;j<b.y1;j++)for(let i=b.x0;i<b.x1;i++){const t=map.tiles[j][i],spec=set.decorations?.[t];if(spec&&!(spec.anchor==='group'&&(map.tiles[j][i-1]===t||map.tiles[j-1]?.[i]===t))){const [ox,oy]=spec.offset||[0,0];emit(spec,i,j,ox,oy,spec.rect[2],spec.rect[3]);}}
 cells((t,i,j)=>{const spec=map.layers?.objects?.[j]?.[i];if(spec)emit(spec,i,j);});
 }
 if(visible.foreground!==false)cells((t,i,j)=>{const spec=map.layers?.foreground?.[j]?.[i];if(spec)draw(spec,i*size-cx,j*size+top-cy);});
}

export function loadTileImages(tileset,baseURL){return Object.fromEntries(Object.entries(tileset.images).map(([id,path])=>{const image=new Image();image.src=new URL(path,baseURL).href;return [id,image];}));}
