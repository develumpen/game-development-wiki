// Pure map editing operations. The runtime JSON format is unchanged.
export function cellLine(from,to){
  let [x,y]=from;const [tx,ty]=to,dx=Math.abs(tx-x),dy=-Math.abs(ty-y),sx=x<tx?1:-1,sy=y<ty?1:-1;
  let error=dx+dy;const cells=[];
  while(true){cells.push([x,y]);if(x===tx&&y===ty)break;const e=2*error;if(e>=dy){error+=dy;x+=sx;}if(e<=dx){error+=dx;y+=sy;}}
  return cells;
}
export function layerValue(map,layer,x,y){
  return layer==='terrain'?map.tiles[y][x]:map.layers?.[layer]?.[y]?.[x]??null;
}
export function writeCell(map,layer,x,y,value){
  if(layer==='terrain'){
    map.tiles[y]=map.tiles[y].slice(0,x)+value+map.tiles[y].slice(x+1);return;
  }
  map.layers||={};
  const grid=map.layers[layer]||=Array.from({length:map.tiles.length},()=>Array(map.tiles[0].length).fill(null));
  grid[y][x]=value&&typeof value==='object'?JSON.parse(JSON.stringify(value)):value;
}
export function floodCells(map,layer,x,y){
  const w=map.tiles[0].length,h=map.tiles.length,key=JSON.stringify(layerValue(map,layer,x,y));
  const queue=[[x,y]],seen=new Set([y*w+x]),out=[];
  for(let i=0;i<queue.length;i++){
    const [cx,cy]=queue[i];
    if(JSON.stringify(layerValue(map,layer,cx,cy))!==key)continue;
    out.push([cx,cy]);
    for(const [nx,ny] of [[cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]]){
      const index=ny*w+nx;
      if(nx<0||ny<0||nx>=w||ny>=h||seen.has(index))continue;
      seen.add(index);queue.push([nx,ny]);
    }
  }
  return out;
}
