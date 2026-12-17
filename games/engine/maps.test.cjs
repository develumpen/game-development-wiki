/* Run: node games/engine/maps.test.cjs */
const assert=require('node:assert/strict');
require('./rpg.js');require('../willowbrook/data.js');
(async()=>{const {worldMap,localMap}=await import('./maps.js');const g=new TileRPG(Willowbrook);
let w=worldMap(g);assert.equal(w.nodes.length,6);assert.equal(w.routes.length,5);assert.equal(w.nodes.find(n=>n.current).id,'town');assert.equal(w.routes.filter(r=>!r.open).length,3);
g.effects([{flag:'brief'},{flag:'chapel'},{flag:'rescued'}]);assert.equal(worldMap(g).routes.filter(r=>!r.open).length,0);
g.interact(g.events().find(e=>e.pass));assert.equal(worldMap(g).nodes.find(n=>n.current).id,'docks');
let m=localMap(g);assert.equal(m.tiles.length,11);assert.equal(m.markers.filter(o=>o.kind==='enemy').length,2);g.effects([{flag:'cult65'}]);assert.equal(localMap(g).markers.filter(o=>o.kind==='enemy').length,1);g.updateMovement(1,0,.05);assert.equal(localMap(g).player.x,g.state.x);
console.log('World routes, locks, position and live minimap markers passed.');})();
