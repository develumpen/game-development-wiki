/* Read-only cartography derived from scenario and runtime state. */
export function worldMap(game){
 const nodes=Object.entries(game.data.worldLayout).map(([id,pos])=>({id,...pos,name:game.data.maps[id].name,current:id===game.state.map}));
 const routes=new Map();
 for(const [id,m] of Object.entries(game.data.maps))for(const ev of m.events){
 if(!ev.pass||!ev.to)continue;
 const key=[id,ev.to.map].sort().join(':');
 const route=routes.get(key)||{from:id,to:ev.to.map,open:true};
 route.open=route.open&&game.eligible(ev.when);routes.set(key,route);
 }
 return {nodes,routes:[...routes.values()]};
}
export function localMap(game){
 const m=game.map();
 return {tiles:m.tiles,solid:game.data.solid,markers:game.events().map(e=>({x:e.x,y:e.y,kind:e.pass?'exit':e.nodes?.some(n=>n.enemy)?'enemy':'object'})),player:{x:game.state.x,y:game.state.y}};
}
