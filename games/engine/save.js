import {encodeSave} from './ecs-save.js';
/* Versioned multi-slot persistence. Storage is injectable for tests and other hosts. */
(function(){
class RPGSaveStore {
 constructor(id,storage=()=>globalThis.localStorage){
 if(typeof id!=='string'||!id)throw Error('A stable game ID is required.');
 this.id=id;this.key='game-development-wiki:rpg:ecs:'+id;this.storage=storage;
 }
 slotKey(slot=1){
     if(!Number.isInteger(slot)||slot<1||slot>3)throw Error('Invalid save slot.');
     return slot===1?this.key:this.key+':slot:'+slot;
 }
 list(game){
     return [1,2,3].map(slot=>({slot,...this.read(game,slot)}));
 }
 backend(){const s=this.storage();if(!s)throw Error('Storage unavailable.');return s;}
 read(game,slot=1){
 try{
 const raw=this.backend().getItem(this.slotKey(slot));if(raw===null)return {status:'empty'};
 const entry=JSON.parse(raw);
 if(!entry||entry.format!==2||entry.snapshot?.version!==3||entry.game!==this.id||!Number.isFinite(entry.savedAt))throw Error('Invalid save.');
 return {status:'ready',savedAt:entry.savedAt,snapshot:game.validateSnapshot(entry.snapshot)};
 }catch(error){return {status:'error',message:'Save unreadable or storage unavailable.'};}
 }
 save(game,slot=1){
 try{
 const snapshot=game.validateSnapshot(game.snapshot());
 const entry={format:2,game:this.id,savedAt:Date.now(),snapshot:encodeSave(snapshot)};
 this.backend().setItem(this.slotKey(slot),JSON.stringify(entry));
 return {status:'ready',savedAt:entry.savedAt,snapshot};
 }catch(error){return {status:'error',message:'Could not save. Previous save unchanged.'};}
 }
 load(game,slot=1){
 const entry=this.read(game,slot);if(entry.status!=='ready')return entry;
 try{game.restore(entry.snapshot);return entry;}catch(error){return {status:'error',message:'Could not load save.'};}
 }
}
globalThis.RPGSaveStore=RPGSaveStore;
})();
