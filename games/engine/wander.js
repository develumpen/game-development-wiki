import {Component} from './scene-ecs.js';
// Runtime-only wandering positions; authored event coordinates remain unchanged.
export function wanderEvents(g,dt){
 const map=g.map(),s=g.state,events=g.events();
 const active=new Set(events);
 for(const id of g.world.query(Component.wander,Component.event,Component.position)){
  const e=g.world.get(id,Component.event).event;
  if(!active.has(e)||e.pass)continue;
  const m=g.motion.get(e)||{x:e.x,y:e.y,wait:1+Math.random()*2};g.motion.set(e,m);
  if(m.wait>0){m.wait-=dt;continue;}
  if(m.tx===undefined){
   const [dx,dy]=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(Math.random()*4)];
   const x=Math.round(m.x)+dx,y=Math.round(m.y)+dy;
   const tile=map.tiles[y]?.[x];
   if(!tile||(map.layers?.collision?.[y]?.[x]??g.data.solid.includes(tile))||Math.hypot(x-e.x,y-e.y)>(g.world.get(id,Component.wander).radius||2)||events.some(o=>o!==e&&Math.hypot((g.motion.get(o)?.x??o.x)-x,(g.motion.get(o)?.y??o.y)-y)<1)||Math.hypot(s.x-x,s.y-y)<1.2){m.wait=.5;continue;}
   m.tx=x;m.ty=y;
  }
  const dx=m.tx-m.x,dy=m.ty-m.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*(g.world.get(id,Component.wander).speed||1));
  if(Math.hypot(s.x-m.tx,s.y-m.ty)<.85){m.wait=.5;continue;}
  if(d>0){m.x+=dx/d*step;m.y+=dy/d*step;}
  if(d<=step){delete m.tx;delete m.ty;m.wait=1+Math.random()*3;}
 }
}
