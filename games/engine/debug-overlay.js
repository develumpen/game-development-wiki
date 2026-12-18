import {tileBounds} from './rendering.js';
import {blockedTile} from './world.js';

export function drawDebugOverlay(context,{map,tileset,view,top=12,grid,collision,events=[],motion}) {
    if (!grid && !collision) return;
    const size=tileset.tileSize;
    const b=tileBounds(view,size,map.tiles[0].length,map.tiles.length);
    const occupied=new Set(events.filter(e=>!e.pass).map(e=>{
        const p=motion?.get(e)||e;
        return Math.round(p.x)+':'+Math.round(p.y);
    }));
    context.save();
    context.lineWidth=1;
    for(let y=b.y0;y<b.y1;y++){
        for(let x=b.x0;x<b.x1;x++){
            const px=x*size-view.x,py=y*size+top-view.y;
            if(collision&&(blockedTile(map,tileset,x,y)||occupied.has(x+':'+y))){
                context.fillStyle='rgba(255,40,40,0.30)';
                context.fillRect(px,py,size,size);
                context.strokeStyle='#ff5555';
                context.strokeRect(px+0.5,py+0.5,size-1,size-1);
            }
            if(grid){
                context.fillStyle='rgba(255,255,255,0.55)';
                context.fillRect(px,py,size,1);
                context.fillRect(px,py,1,size);
            }
        }
    }
    context.restore();
}
