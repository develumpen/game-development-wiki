import {depthSort} from '../engine/rendering.js';
import {drawAnimatedSprite} from '../engine/animation.js';
import {studies,studyHasActor} from '../../examples/study-maps.js';
import {drawTerrain,blockedTile} from '../engine/world.js';
export function renderMap({ctx,canvas,m,p,world,images,visible,size,w,h,collisionDrag,collisionSource,showGrid,hover,tool,rectangle,brush,layer,protectedCell}) {
    const mapId = Object.keys(p.world.maps).find(id=>p.world.maps[id]===m);
    const entities = [...world.query('position')].filter(id=>world.get(id,'position').mapId===mapId);
    const spawn = world.get('player','position');
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#283039';ctx.fillRect(0,0,canvas.width,canvas.height);
    drawTerrain(ctx,m,p.tilesets,images,0,0,0,{...visible,objects:false,foreground:false});
    const queue=[];
    drawTerrain(ctx,m,p.tilesets,images,0,0,0,{...visible,background:false,foreground:false},null,queue);
    if(visible.events){
      const actors=entities.filter(id=>world.has(id,'sprite')).map(id=>({...world.get(id,'position'),sprite:world.get(id,'sprite').id}));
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
      for(const id of entities){
        const position=world.get(id,'position');
        const pass=world.get(id,'interaction')?.pass;
        marker(position.x,position.y,pass?'G':'E',pass?'#73d6af':'#f1c56b');
      }
      if(p.world.maps[spawn?.map]===m)marker(spawn.x,spawn.y,'S','#a3c9ff');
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
