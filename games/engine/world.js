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
export function drawTerrain(ctx,map,tileset,images,cx,cy,top=0,visible={}){
 const size=tileset.tileSize,set=tileset.sets[map.tileset];
 const draw=(spec,x,y,w=size,h=size)=>{const img=images[spec.image];if(img?.complete&&img.naturalWidth)ctx.drawImage(img,...spec.rect,x,y,w,h);};
 if(visible.background!==false)map.tiles.forEach((row,j)=>[...row].forEach((t,i)=>{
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
 }));
 if(visible.background!==false)map.layers?.background?.forEach((row,j)=>row.forEach((spec,i)=>{if(spec)draw(spec,i*size-cx,j*size+top-cy);}));
 if(visible.objects!==false)map.tiles.forEach((row,j)=>[...row].forEach((t,i)=>{const spec=set.decorations?.[t];if(!spec||(spec.anchor==='group'&&(row[i-1]===t||map.tiles[j-1]?.[i]===t)))return;const [ox,oy]=spec.offset||[0,0];draw(spec,i*size-cx+ox,j*size+top-cy+oy,spec.rect[2],spec.rect[3]);}));
 for(const layer of ['objects','foreground'])if(visible[layer]!==false)map.layers?.[layer]?.forEach((row,j)=>row.forEach((spec,i)=>{if(spec)draw(spec,i*size-cx,j*size+top-cy);}));
}

export function loadTileImages(tileset,baseURL){return Object.fromEntries(Object.entries(tileset.images).map(([id,path])=>{const image=new Image();image.src=new URL(path,baseURL).href;return [id,image];}));}
