// World-space rectangles use exclusive right/bottom edges.
export function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
export function tileBounds(view,size,cols,rows,pad=0){
 const clamp=(v,max)=>Math.max(0,Math.min(max,v));
 return {x0:clamp(Math.floor(view.x/size)-pad,cols),y0:clamp(Math.floor(view.y/size)-pad,rows),x1:clamp(Math.ceil((view.x+view.w)/size)+pad,cols),y1:clamp(Math.ceil((view.y+view.h)/size)+pad,rows)};
}
export function spriteBounds(clip,x,y){const [w,h]=clip?.drawSize||clip?.frames?.[0]?.slice(2)||[16,16], [ax,ay]=clip?.anchor||[w/2,h];return {x:x-(clip?.flipX?w-ax:ax),y:y-ay,w,h};}
export function depthSort(items){return items.sort((a,b)=>a.depth-b.depth);}
export function createChunkCache({chunkSize=8,maxChunks=64,prefetchBudget=1,makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}}={}){
 if(!Number.isInteger(chunkSize)||chunkSize<1||!Number.isInteger(maxChunks)||maxChunks<1||!Number.isInteger(prefetchBudget)||prefetchBudget<0)throw Error('Invalid cache settings');
 const cache=new Map();let source=null;
 const stats={hits:0,misses:0,prefetched:0,draws:0,chunks:0};
 function clear(){cache.clear();source=null;}
 function draw(ctx,map,size,view,top,paint){
 if(source!==map){clear();source=map;}
 Object.assign(stats,{hits:0,misses:0,prefetched:0,draws:0});
 const span=size*chunkSize,cols=Math.ceil(map.tiles[0].length/chunkSize),rows=Math.ceil(map.tiles.length/chunkSize);
 const visible=tileBounds(view,span,cols,rows),near=tileBounds(view,span,cols,rows,1);
 function get(x,y){const key=x+','+y;if(cache.has(key)){const c=cache.get(key);cache.delete(key);cache.set(key,c);stats.hits++;return c;}
 const w=Math.min(span,map.tiles[0].length*size-x*span),h=Math.min(span,map.tiles.length*size-y*span),c=makeCanvas(w,h),g=c.getContext('2d');g.imageSmoothingEnabled=false;paint(g,{x:x*span,y:y*span,w,h});cache.set(key,c);stats.misses++;while(cache.size>maxChunks)cache.delete(cache.keys().next().value);return c;}
 for(let y=visible.y0;y<visible.y1;y++)for(let x=visible.x0;x<visible.x1;x++){const c=get(x,y);ctx.drawImage(c,x*span-view.x,y*span-view.y+top);stats.draws++;}
 for(let y=near.y0;y<near.y1&&stats.prefetched<prefetchBudget;y++)for(let x=near.x0;x<near.x1&&stats.prefetched<prefetchBudget;x++){if(x>=visible.x0&&x<visible.x1&&y>=visible.y0&&y<visible.y1||cache.has(x+','+y))continue;get(x,y);stats.prefetched++;}
 stats.chunks=cache.size;return stats;
 }
 return {draw,clear,stats};
}
