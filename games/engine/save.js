/* Versioned single-slot persistence. Storage is injectable for tests and other hosts. */
(function(){
class RPGSaveStore {
 constructor(id,storage=()=>globalThis.localStorage){
 if(typeof id!=='string'||!id)throw Error('A stable game ID is required.');
 this.id=id;this.key='game-development-wiki:rpg:'+id;this.storage=storage;
 }
 backend(){const s=this.storage();if(!s)throw Error('Storage unavailable.');return s;}
 read(game){
 try{
 const raw=this.backend().getItem(this.key);if(raw===null)return {status:'empty'};
 const entry=JSON.parse(raw);
 if(!entry||entry.format!==1||entry.game!==this.id||!Number.isFinite(entry.savedAt))throw Error('Invalid save.');
 return {status:'ready',savedAt:entry.savedAt,snapshot:game.validateSnapshot(entry.snapshot)};
 }catch(error){return {status:'error',message:'Save unreadable or storage unavailable.'};}
 }
 save(game){
 try{
 const snapshot=game.validateSnapshot(game.snapshot());
 const entry={format:1,game:this.id,savedAt:Date.now(),snapshot};
 this.backend().setItem(this.key,JSON.stringify(entry));
 return {status:'ready',savedAt:entry.savedAt,snapshot};
 }catch(error){return {status:'error',message:'Could not save. Previous save unchanged.'};}
 }
 load(game){
 const entry=this.read(game);if(entry.status!=='ready')return entry;
 try{game.restore(entry.snapshot);return entry;}catch(error){return {status:'error',message:'Could not load save.'};}
 }
}
globalThis.RPGSaveStore=RPGSaveStore;
})();
