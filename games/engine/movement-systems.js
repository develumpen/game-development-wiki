export function updateMovementSystem(dx,dy,dt){
 if(this.mode!=='world'||(!dx&&!dy))return;
 const s=this.state,len=Math.hypot(dx,dy),speed=this.data.moveSpeed??4;
 this.facing=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:dy?[0,Math.sign(dy)]:[Math.sign(dx),0];
 const distance=speed*Math.min(Math.max(dt,0),0.05);
 const blocked=(x,y)=>{
 const radius=0.28;
 for(const ox of [-radius,radius])for(const oy of [-radius,radius]){
 const tx=Math.floor(x+ox+0.5),ty=Math.floor(y+oy+0.5),tile=this.map().tiles[ty]?.[tx];
 if(!tile||(this.map().layers?.collision?.[ty]?.[tx]??this.data.solid.includes(tile))||this.events().some(e=>!e.pass&&Math.round(this.motion.get(e)?.x??e.x)===tx&&Math.round(this.motion.get(e)?.y??e.y)===ty))return true;
 }return false;};
 const nx=s.x+dx/len*distance,ny=s.y+dy/len*distance;
 if(!blocked(nx,s.y))s.x=nx;
 if(!blocked(s.x,ny))s.y=ny;
 const gate=this.events().find(e=>e.pass&&Math.abs(e.x-s.x)<0.35&&Math.abs(e.y-s.y)<0.35);
 if(gate&&!this.gateLock){this.interact(gate);this.gateLock=true;}
 else if(!gate)this.gateLock=false;
 }
