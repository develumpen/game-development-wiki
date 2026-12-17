/* Full story route with actual continuous movement and collision. */
require('./rpg.js');require('../innsmouth/data.js');
const result=(()=>{
const g=new TileRPG(Innsmouth);let steps=0,dialog=0,battles=0;
const drain=()=>{while(g.mode==='dialog'){dialog++;g.button('a');}};
function pathTo(tx,ty,pass=false){
const s=g.state,start=[Math.round(s.x),Math.round(s.y)],q=[[start]],seen=new Set([start.join(',')]);
const blocked=(x,y)=>!g.map().tiles[y]?.[x]||g.data.solid.includes(g.map().tiles[y][x])||g.events().some(e=>e.x===x&&e.y===y&&(!e.pass||(x!==tx||y!==ty)));
while(q.length){const path=q.shift(),[x,y]=path.at(-1);if(pass?x===tx&&y===ty:Math.abs(x-tx)+Math.abs(y-ty)===1)return path;
for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){const xx=x+dx,yy=y+dy,key=xx+','+yy;if(!seen.has(key)&&!blocked(xx,yy)){seen.add(key);q.push([...path,[xx,yy]]);}}}throw Error('No path '+s.map+' '+tx+','+ty);}
function walk(tx,ty,pass=false){
const p=pathTo(tx,ty,pass),old=g.state.map;
for(const [x,y] of p){for(let k=0;k<40&&g.state.map===old;k++){
const dx=x-g.state.x,dy=y-g.state.y,len=Math.hypot(dx,dy);if(len<.00001)break;g.updateMovement(dx,dy,Math.min(.05,len/(g.data.moveSpeed??4)));steps++;}if(g.state.map!==old)break;}
if(pass){if(g.state.map===old)throw Error('Gate did not transition '+old+' '+tx+','+ty);return;}
const dx=tx-g.state.x,dy=ty-g.state.y;g.facing=[Math.sign(dx),Math.sign(dy)];const target=g.nearbyEvent();if(target?.x!==tx||target?.y!==ty)throw Error('Wrong nearby event '+old+' '+tx+','+ty);g.button('a');drain();if(g.mode==='combat'){battles++;while(g.mode==='combat'){if(g.state.hp<12&&g.count('tonic'))g.combat('Medicine');else g.combat('Attack');}drain();if(g.mode!=='world')throw Error('Lost combat');}}
walk(2,8);walk(7,3);walk(14,5,true);walk(6,5);walk(11,8);walk(14,8,true);walk(5,8);walk(12,3);walk(13,1);walk(14,9,true);walk(3,12);walk(10,13);walk(6,8);walk(10,10);walk(15,5);walk(21,2);if(g.mode!=='choice')throw Error('No puzzle');g.button('down');g.button('a');drain();walk(21,2);g.button('a');drain();if(!g.count('manifest'))throw Error('No manifest');walk(1,13,true);walk(13,1);walk(1,8,true);walk(1,5,true);walk(2,8);walk(14,5,true);walk(14,2,true);walk(3,1);walk(2,5);walk(5,7);walk(9,4);walk(12,2);walk(14,8,true);walk(3,11);walk(10,13);walk(6,7);walk(11,11);walk(14,2);walk(21,5);walk(21,2);walk(1,13,true);walk(13,1);if(g.mode!=='end')throw Error(g.mode);return {mode:g.mode,quests:g.state.quests,steps,dialog,battles,hp:g.state.hp,tonic:g.count('tonic'),simulationSecondsAt20Hz:steps/20};
})();
console.log(result);
