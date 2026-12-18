import {canOccupy,moveEntity} from './collision-system.js';
export function updateMovementSystem(dx,dy,dt) {
    if (this.mode !== 'world' || (!dx && !dy)) return;
    const p = this.world.get(this.playerEntity, 'position');
    const length = Math.hypot(dx,dy);
    const speed = this.data.moveSpeed ?? 4;
    this.facing = Math.abs(dx)>Math.abs(dy) ? [Math.sign(dx),0] : dy ? [0,Math.sign(dy)] : [Math.sign(dx),0];
    const distance = speed * Math.min(Math.max(dt,0),0.05);
    const events = this.events();
    const active = new Set(events.map(event=>event.entityId));
    const map = this.map();
    moveEntity(this.world,this.playerEntity,dx/length*distance,dy/length*distance,
        (x,y)=>canOccupy(this.world,{map,solid:this.data.solid,active,entity:this.playerEntity,x,y}));
    const gate = events.find(e=>e.pass&&Math.abs(e.x-p.x)<0.35&&Math.abs(e.y-p.y)<0.35);
    if (gate && !this.gateLock) {
        this.interact(gate);
        this.gateLock=true;
    } else if (!gate) {
        this.gateLock=false;
    }
}
