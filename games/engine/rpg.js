import {beginDialogue,advanceDialogue,applyDialogueChoice} from './dialogue-system.js';
import {decodeSave} from './ecs-save.js';
import {ensureEntityIds} from './entity-ids.js';
import {questDetails,enemyRecords,journalEntry,recordQuestDialogue} from './progress-system.js';
import {combatActions} from './combat-systems.js';
import {addEvent,Component,initializeRuntimeEntities} from './scene-ecs.js';
import {createMotionStore,createRuntimeState,initialPlayerState,initializePlayerComponents} from './runtime-state.js';
import {fightSystem,combatSystem} from './combat-systems.js';
import {updateMovementSystem} from './movement-systems.js';
import {activeEvents,eligibleSystem,effectsSystem,nearbyEventSystem,interactSystem,nearbyEntitySystem,interactEntitySystem} from './interaction-systems.js';
import {countSystem,giveSystem,useSystem} from './inventory-systems.js';
/* Data-driven, single-character tile RPG. No DOM or setting dependencies. */
(function(){
// Observer: listeners are scoped to a runtime, not a global singleton.
class Events {
 constructor(){this.listeners=new Set();}
 subscribe(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
 emit(event){for(const fn of [...this.listeners])fn(event);}
}
// Command: action IDs resolve to reusable combat operations.

const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
class RPG {
 get state(){return this.runtime.state;}
 set state(value){
    this.runtime=createRuntimeState(value);
    this.world=this.runtime.world;
    this.playerEntity=this.runtime.player;
    initializePlayerComponents(this.world,this.playerEntity,this.data,this.entityRecords);
    this.authoredEvents=new Map();
    if(this.entityRecords){
        initializeRuntimeEntities(this.world,this.entityRecords);
        for(const {id,components} of this.entityRecords){
            if(id==='player') continue;
            const {mapId,x,y}=components.position;
            const event={...components.event,...components.interaction,entityId:id,x,y};
            if(components.sprite) event.sprite=components.sprite.id;
            if(components.dialogue) event.nodes=components.dialogue;
            if(components.wander) event.wander=components.wander;
            this.authoredEvents.set(id,event);
        }
    }else{
        for(const [mapId,map] of Object.entries(this.data.maps)){
            for(const event of map.events){
                this.authoredEvents.set(event.entityId,event);
                addEvent(this.world,event.entityId,event,{mapId,retainSource:false});
            }
        }
    }
 }
 get mode(){return this.world.get(this.playerEntity,'session').mode;}
 set mode(value){this.world.get(this.playerEntity,'session').mode=value;}
 get cursor(){return this.world.get(this.playerEntity,'session').cursor;}
 set cursor(value){this.world.get(this.playerEntity,'session').cursor=value;}
 get lines(){return this.world.get(this.playerEntity,'conversation').lines;}
 set lines(value){this.world.get(this.playerEntity,'conversation').lines=value;}
 get choices(){return this.world.get(this.playerEntity,'conversation').choices;}
 set choices(value){this.world.get(this.playerEntity,'conversation').choices=value;}
 get choiceJournal(){return this.world.get(this.playerEntity,'conversation').choiceJournal;}
 set choiceJournal(value){this.world.get(this.playerEntity,'conversation').choiceJournal=value;}
 get turn(){return this.world.get(this.playerEntity,'battle').turn;}
 set turn(value){this.world.get(this.playerEntity,'battle').turn=value;}
 get message(){return this.world.get(this.playerEntity,'battle').message;}
 set message(value){this.world.get(this.playerEntity,'battle').message=value;}
 get reward(){return this.world.get(this.playerEntity,'battle').reward;}
 set reward(value){this.world.get(this.playerEntity,'battle').reward=value;}
 get battleJournal(){return this.world.get(this.playerEntity,'battle').battleJournal;}
 set battleJournal(value){this.world.get(this.playerEntity,'battle').battleJournal=value;}
 get facing(){return this.world.get(this.playerEntity,'locomotion').facing;}
 set facing(value){this.world.get(this.playerEntity,'locomotion').facing=value;}
 get gateLock(){return this.world.get(this.playerEntity,'locomotion').gateLock;}
 set gateLock(value){this.world.get(this.playerEntity,'locomotion').gateLock=value;}
 constructor(data,entityRecords=null){if(!entityRecords)ensureEntityIds(data.maps);this.entityRecords=entityRecords;this.data=data;this.bus=new Events();this.reset();}
 reset(){this.opponentEntity=null;this.enemy=null;this.enemyId=null;const d=this.data;this.state=initialPlayerState(d,this.entityRecords);this.motion=createMotionStore(this.world);this.after=null;this.mode='world';this.cursor=0;this.facing=[0,-1];this.gateLock=false;this.battleJournal=null;this.choiceJournal=null;}
 // Save only stable exploration state, never transient dialogue callbacks or combat.
 snapshot(){
 if(this.mode!=='world')throw Error('Save during exploration only.');
 return JSON.parse(JSON.stringify({version:2,state:this.state,facing:this.facing,gateLock:this.gateLock}));
 }
 validateSnapshot(save){
 save=decodeSave(save);
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const safeKey=k=>!['__proto__','constructor','prototype'].includes(k);
 const invalid=()=>{throw Error('Invalid or incompatible save.');};
 if(!record(save)||![1,2].includes(save.version)||!record(save.state))invalid();
 const s=save.state,d=this.data;
 if(typeof s.map!=='string'||!Object.hasOwn(d.maps,s.map)||!Number.isFinite(s.x)||!Number.isFinite(s.y)||s.maxHp!==d.hp||!Number.isFinite(s.hp)||s.hp<=0||s.hp>s.maxHp)invalid();
 if(!record(s.bag)||!record(s.flags)||!record(s.quests))invalid();
 if(Object.entries(s.bag).some(([k,v])=>!safeKey(k)||!Object.hasOwn(d.items,k)||!Number.isSafeInteger(v)||v<0))invalid();
 if(Object.entries(s.flags).some(([k,v])=>!safeKey(k)||typeof v!=='boolean'))invalid();
 if(Object.entries(s.quests).some(([k,v])=>!safeKey(k)||!Object.hasOwn(d.quests,k)||typeof v!=='string'||v.length>120))invalid();
 if(!Array.isArray(save.facing)||save.facing.length!==2||!Object.values(dirs).some(([x,y])=>x===save.facing[0]&&y===save.facing[1])||typeof save.gateLock!=='boolean')invalid();
 const journal=save.version===1?this.migrateJournal(s):{questLog:s.questLog,defeated:s.defeated};
 if(!record(journal.questLog)||!record(journal.defeated))invalid();
 for(const [id,entries] of Object.entries(journal.questLog)){
 if(!safeKey(id)||!Object.hasOwn(d.quests,id)||!Object.hasOwn(s.quests,id)||!Array.isArray(entries)||entries.length>1000)invalid();
 for(const entry of entries){
 if(!record(entry)||typeof entry.title!=='string'||entry.title.length>120||typeof entry.map!=='string'||!Object.hasOwn(d.maps,entry.map)||!Array.isArray(entry.lines)||!entry.lines.length||entry.lines.length>100||entry.lines.some(l=>typeof l!=='string'||l.length>2000))invalid();
 }}
 for(const [id,n] of Object.entries(journal.defeated))if(!safeKey(id)||!Object.hasOwn(d.enemies,id)||!Number.isSafeInteger(n)||n<0)invalid();
 const m=d.maps[s.map],eligible=(c={})=>(!c.flag||s.flags[c.flag]===true)&&(!c.not||s.flags[c.not]!==true)&&(!c.item||(s.bag[c.item]||0)>0);
 for(const ox of [-.28,.28])for(const oy of [-.28,.28]){
 const x=Math.floor(s.x+ox+.5),y=Math.floor(s.y+oy+.5),tile=m.tiles[y]?.[x];
 if(!tile||(m.layers?.collision?.[y]?.[x]??d.solid.includes(tile))||this.sceneEvents(s.map).some(ev=>!ev.pass&&ev.x===x&&ev.y===y&&eligible(ev.when)))invalid();
 }
 return {version:2,state:{map:s.map,x:s.x,y:s.y,hp:s.hp,maxHp:s.maxHp,bag:{...s.bag},flags:{...s.flags},quests:{...s.quests},questLog:JSON.parse(JSON.stringify(journal.questLog)),defeated:{...journal.defeated}},facing:[...save.facing],gateLock:save.gateLock};
 }
 restore(save){
 const clean=this.validateSnapshot(save);
 this.opponentEntity=null;this.state=clean.state;this.motion=createMotionStore(this.world);this.facing=clean.facing;this.gateLock=clean.gateLock;
 this.mode='world';this.cursor=0;this.lines=[];this.after=null;this.choices=[];this.enemy=null;this.enemyId=null;this.reward=null;this.turn=0;this.message='';this.battleJournal=null;this.choiceJournal=null;
 this.bus.emit({type:'load'});
 }
 // Journal records are plain data, never executable dialogue callbacks.
 questDetails(id){return questDetails(this.world,this.playerEntity,this.data,id);}
 enemyRecords(){return enemyRecords(this.world,this.playerEntity,this.data);}
 journalEntry(node,map){return journalEntry(this.data,node,map);}
 recordQuestDialogue(node,map,effects){return recordQuestDialogue(this.world,this.playerEntity,this.data,node,map,effects);}
 // Version 1 had flags but no journal. Recover provable milestones and flagged encounters.
 migrateJournal(s){
 const questLog={},defeated={};
 for(const map of Object.keys(this.data.maps))for(const ev of this.sceneEvents(map))for(const node of ev.nodes||[]){
 const effects=node.effects||[],flag=effects.find(e=>e.flag)?.flag;
 if(node.enemy&&flag&&s.flags[flag]===true&&Object.hasOwn(this.data.enemies,node.enemy))defeated[node.enemy]=(defeated[node.enemy]||0)+1;
 for(const effect of effects.filter(e=>e.quest)){
 if(!Object.hasOwn(s.quests,effect.quest))continue;
 if(!(flag?s.flags[flag]===true:s.quests[effect.quest]===effect.status))continue;
 const list=questLog[effect.quest]||=[];list.push(this.journalEntry(node,map));
 }}
 return {questLog,defeated};
 }
 count(id){return countSystem.call(this,...arguments);}
 give(id,n=1){return giveSystem.call(this,...arguments);}
 eligible(c={}){return eligibleSystem.call(this,...arguments);}
 effects(list=[]){return effectsSystem.call(this,...arguments);}
 sceneEvents(mapId){
    return [...this.world.query(Component.position)].filter(id=>this.world.get(id,Component.position).mapId===mapId&&this.authoredEvents.has(id)).map(id=>this.authoredEvents.get(id));
 }
 map(){return this.data.maps[this.state.map];}
 events(){return activeEvents(this.world,this.playerEntity).map(id=>this.authoredEvents.get(id));}
 say(lines,after){beginDialogue(this.world,this.playerEntity,lines);this.after=after;}
 advance(){if(advanceDialogue(this.world,this.playerEntity)){const fn=this.after;this.after=null;fn?.();}}
 updateMovement(dx,dy,dt){return updateMovementSystem.call(this,...arguments);}
 nearbyEntity(){return nearbyEntitySystem.call(this);}
 interactEntity(id){return interactEntitySystem.call(this,id);}
 nearbyEvent(){return nearbyEventSystem.call(this,...arguments);}
 interact(e){return interactSystem.call(this,...arguments);}
 fight(id,effects){return fightSystem.call(this,...arguments);}
 use(id){return useSystem.call(this,...arguments);}
 combat(action){return combatSystem.call(this,...arguments);}
 options(){if(this.mode==='combat')return combatActions;if(this.mode==='choice')return this.choices.map(c=>c.label);if(this.mode==='bag')return Object.keys(this.state.bag).filter(k=>this.count(k)>0);return [];}
 button(a){if(this.mode==='end'||this.mode==='defeat'){if(a==='start')this.reset();return;}if(this.mode==='dialog'){if(a==='a')this.advance();return;}if(this.mode==='journal'){if(a==='b'||a==='select')this.mode='world';return;}if(this.mode==='world'){if(dirs[a])return;else if(a==='a'){this.interactEntity(this.nearbyEntity());}else if(a==='b'){this.mode='bag';this.cursor=0;}else if(a==='select'||a==='start')this.mode='journal';return;}const opts=this.options();if(a==='up'||a==='down')this.cursor=(this.cursor+(a==='up'?-1:1)+opts.length)%Math.max(1,opts.length);if(a==='b'&&this.mode==='bag')this.mode='world';if(a!=='a'||!opts.length)return;if(this.mode==='combat')this.combat(opts[this.cursor]);else if(this.mode==='bag'){this.use(opts[this.cursor]);this.cursor=0;}else if(this.mode==='choice'){applyDialogueChoice(this);}}
}
globalThis.TileRPG=RPG;
})();
