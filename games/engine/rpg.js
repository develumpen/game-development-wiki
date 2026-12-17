/* Data-driven, single-character tile RPG. No DOM or setting dependencies. */
(function(){
// Observer: listeners are scoped to a runtime, not a global singleton.
class Events {
 constructor(){this.listeners=new Set();}
 subscribe(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
 emit(event){for(const fn of [...this.listeners])fn(event);}
}
// Command: action IDs resolve to reusable combat operations.
const attacks={
 Attack(g){g.enemy.hp-=g.data.attack;return {};},
 Guard(){return {guard:true};},
 Medicine(g){const id=Object.keys(g.state.bag).find(k=>g.count(k)&&g.data.items[k]?.heal);return {cancel:!g.use(id)};}
};
const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
class RPG {
 constructor(data){this.data=data;this.bus=new Events();this.reset();}
 reset(){const d=this.data;this.state={...d.spawn,hp:d.hp,maxHp:d.hp,bag:{...d.bag},flags:{},quests:{}};this.mode='world';this.cursor=0;this.facing=[0,-1];this.gateLock=false;}
 // Save only stable exploration state, never transient dialogue callbacks or combat.
 snapshot(){
 if(this.mode!=='world')throw Error('Save during exploration only.');
 return JSON.parse(JSON.stringify({version:1,state:this.state,facing:this.facing,gateLock:this.gateLock}));
 }
 validateSnapshot(save){
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const safeKey=k=>!['__proto__','constructor','prototype'].includes(k);
 const invalid=()=>{throw Error('Invalid or incompatible save.');};
 if(!record(save)||save.version!==1||!record(save.state))invalid();
 const s=save.state,d=this.data;
 if(typeof s.map!=='string'||!Object.hasOwn(d.maps,s.map)||!Number.isFinite(s.x)||!Number.isFinite(s.y)||s.maxHp!==d.hp||!Number.isFinite(s.hp)||s.hp<=0||s.hp>s.maxHp)invalid();
 if(!record(s.bag)||!record(s.flags)||!record(s.quests))invalid();
 if(Object.entries(s.bag).some(([k,v])=>!safeKey(k)||!Object.hasOwn(d.items,k)||!Number.isSafeInteger(v)||v<0))invalid();
 if(Object.entries(s.flags).some(([k,v])=>!safeKey(k)||typeof v!=='boolean'))invalid();
 if(Object.entries(s.quests).some(([k,v])=>!safeKey(k)||!Object.hasOwn(d.quests,k)||typeof v!=='string'||v.length>120))invalid();
 if(!Array.isArray(save.facing)||save.facing.length!==2||!Object.values(dirs).some(([x,y])=>x===save.facing[0]&&y===save.facing[1])||typeof save.gateLock!=='boolean')invalid();
 const m=d.maps[s.map],eligible=(c={})=>(!c.flag||s.flags[c.flag]===true)&&(!c.not||s.flags[c.not]!==true)&&(!c.item||(s.bag[c.item]||0)>0);
 for(const ox of [-.28,.28])for(const oy of [-.28,.28]){
 const x=Math.floor(s.x+ox+.5),y=Math.floor(s.y+oy+.5),tile=m.tiles[y]?.[x];
 if(!tile||d.solid.includes(tile)||m.events.some(ev=>!ev.pass&&ev.x===x&&ev.y===y&&eligible(ev.when)))invalid();
 }
 return {version:1,state:{map:s.map,x:s.x,y:s.y,hp:s.hp,maxHp:s.maxHp,bag:{...s.bag},flags:{...s.flags},quests:{...s.quests}},facing:[...save.facing],gateLock:save.gateLock};
 }
 restore(save){
 const clean=this.validateSnapshot(save);
 this.state=clean.state;this.facing=clean.facing;this.gateLock=clean.gateLock;
 this.mode='world';this.cursor=0;this.lines=[];this.after=null;this.choices=[];this.enemy=null;this.enemyId=null;this.reward=null;this.turn=0;this.message='';
 this.bus.emit({type:'load'});
 }
 count(id){return this.state.bag[id]||0;}
 give(id,n=1){const before=this.count(id);this.state.bag[id]=Math.max(0,before+n);if(before!==this.count(id))this.bus.emit({type:'inventory',id,count:this.count(id)});}
 eligible(c={}){return (!c.flag||!!this.state.flags[c.flag])&&(!c.not||!this.state.flags[c.not])&&(!c.item||this.count(c.item)>0);}
 effects(list=[]){for(const e of list){if(e.item)this.give(e.item,e.n??1);if(e.flag)this.state.flags[e.flag]=true;if(e.quest){this.state.quests[e.quest]=e.status;this.bus.emit({type:'quest',id:e.quest,status:e.status});}if(e.heal)this.state.hp=Math.min(this.state.maxHp,this.state.hp+e.heal);if(e.end)this.mode='end';}}
 map(){return this.data.maps[this.state.map];}
 events(){return this.map().events.filter(e=>this.eligible(e.when));}
 say(lines,after){this.lines=lines.slice();this.after=after;this.mode='dialog';}
 advance(){this.lines.shift();if(!this.lines.length){this.mode='world';const fn=this.after;this.after=null;fn?.();}}
 updateMovement(dx,dy,dt){
 if(this.mode!=='world'||(!dx&&!dy))return;
 const s=this.state,len=Math.hypot(dx,dy),speed=this.data.moveSpeed??4;
 this.facing=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:dy?[0,Math.sign(dy)]:[Math.sign(dx),0];
 const distance=speed*Math.min(Math.max(dt,0),0.05);
 const blocked=(x,y)=>{
 const radius=0.28;
 for(const ox of [-radius,radius])for(const oy of [-radius,radius]){
 const tx=Math.floor(x+ox+0.5),ty=Math.floor(y+oy+0.5),tile=this.map().tiles[ty]?.[tx];
 if(!tile||this.data.solid.includes(tile)||this.events().some(e=>!e.pass&&e.x===tx&&e.y===ty))return true;
 }return false;};
 const nx=s.x+dx/len*distance,ny=s.y+dy/len*distance;
 if(!blocked(nx,s.y))s.x=nx;
 if(!blocked(s.x,ny))s.y=ny;
 const gate=this.events().find(e=>e.pass&&Math.abs(e.x-s.x)<0.35&&Math.abs(e.y-s.y)<0.35);
 if(gate&&!this.gateLock){this.interact(gate);this.gateLock=true;}
 else if(!gate)this.gateLock=false;
 }
 nearbyEvent(){const s=this.state;return this.events().filter(e=>!e.pass).map(e=>({e,dx:e.x-s.x,dy:e.y-s.y})).filter(o=>Math.hypot(o.dx,o.dy)<1.65&&o.dx*this.facing[0]+o.dy*this.facing[1]>0.15).sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy))[0]?.e;}
 interact(e){if(!e)return;if(e.to){Object.assign(this.state,e.to);return;}const node=e.nodes?.find(n=>this.eligible(n.when));if(!node)return;this.say(node.lines,()=>{if(node.enemy)this.fight(node.enemy,node.effects);else if(node.choices){this.choices=node.choices;this.cursor=0;this.mode='choice';}else this.effects(node.effects);});}
 fight(id,effects){this.enemy={...this.data.enemies[id]};this.enemyId=id;this.reward=effects;this.turn=0;this.cursor=0;this.message='An enemy approaches.';this.mode='combat';}
 use(id){const item=this.data.items[id];if(!item?.heal||!this.count(id)||this.state.hp===this.state.maxHp)return false;this.give(id,-1);this.effects([{heal:item.heal}]);return true;}
 combat(action){const s=this.state,e=this.enemy;if(!Object.hasOwn(attacks,action))return;const {guard=false,cancel=false}=attacks[action](this);if(cancel){this.message='Cannot use medicine.';return;}if(e.hp<=0){this.bus.emit({type:'victory',id:this.enemyId});this.say(['Victory!',e.name+' retreats.'],()=>this.effects(this.reward));return;}this.turn++;const hit=Math.max(1,(this.turn%3===0?e.attack+3:e.attack)-(guard?e.attack:0));s.hp=Math.max(0,s.hp-hit);this.message=(guard?'Guarded. ':'')+'Took '+hit+' damage.';if(this.turn%3===2)this.message='Heavy blow next! Guard or finish it.';if(s.hp===0)this.mode='defeat';}
 options(){if(this.mode==='combat')return Object.keys(attacks);if(this.mode==='choice')return this.choices.map(c=>c.label);if(this.mode==='bag')return Object.keys(this.state.bag).filter(k=>this.count(k)>0);return [];}
 button(a){if(this.mode==='end'||this.mode==='defeat'){if(a==='start')this.reset();return;}if(this.mode==='dialog'){if(a==='a')this.advance();return;}if(this.mode==='journal'){if(a==='b'||a==='select')this.mode='world';return;}if(this.mode==='world'){if(dirs[a])return;else if(a==='a'){this.interact(this.nearbyEvent());}else if(a==='b'){this.mode='bag';this.cursor=0;}else if(a==='select'||a==='start')this.mode='journal';return;}const opts=this.options();if(a==='up'||a==='down')this.cursor=(this.cursor+(a==='up'?-1:1)+opts.length)%Math.max(1,opts.length);if(a==='b'&&this.mode==='bag')this.mode='world';if(a!=='a'||!opts.length)return;if(this.mode==='combat')this.combat(opts[this.cursor]);else if(this.mode==='bag'){this.use(opts[this.cursor]);this.cursor=0;}else if(this.mode==='choice'){const c=this.choices[this.cursor];this.mode='world';this.effects(c.effects);if(c.lines)this.say(c.lines);}}
}
globalThis.TileRPG=RPG;
})();
