import {damage,createOpponent,opponentView} from './combat-components.js';
const attacks={
 Attack(g){damage(g.world,g.opponentEntity,g.data.attack);return {};},
 Guard(){return {guard:true};},
 Medicine(g){const id=Object.keys(g.state.bag).find(k=>g.count(k)&&g.data.items[k]?.heal);return {cancel:!g.use(id)};}
};
export function fightSystem(id,effects){this.battleJournal=null;if(this.opponentEntity)this.world.destroy(this.opponentEntity);this.opponentEntity=createOpponent(this.world,this.data.enemies[id]);this.enemy=opponentView(this.world,this.opponentEntity,this.data.enemies[id]);this.enemyId=id;this.reward=effects;this.turn=0;this.cursor=0;this.message='An enemy approaches.';this.mode='combat';}
export function combatSystem(action){const s=this.state,e=this.enemy;if(!Object.hasOwn(attacks,action))return;const {guard=false,cancel=false}=attacks[action](this);if(cancel){this.message='Cannot use medicine.';return;}if(e.hp<=0){s.defeated[this.enemyId]=(s.defeated[this.enemyId]||0)+1;this.bus.emit({type:'victory',id:this.enemyId});this.say(['Victory!',e.name+' retreats.'],()=>{if(this.battleJournal){this.recordQuestDialogue(this.battleJournal.node,this.battleJournal.map);this.battleJournal=null;}this.effects(this.reward);});return;}this.turn++;const hit=Math.max(1,(this.turn%3===0?e.attack+3:e.attack)-(guard?e.attack:0));damage(this.world,this.playerEntity,hit);this.message=(guard?'Guarded. ':'')+'Took '+hit+' damage.';if(this.turn%3===2)this.message='Heavy blow next! Guard or finish it.';if(s.hp===0)this.mode='defeat';}

export const combatActions=Object.keys(attacks);
