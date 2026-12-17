/* Run: node games/engine/world.test.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs');
require('./rpg.js');require('../willowbrook/data.js');
(async()=>{const {compileWorld,drawTerrain}=await import('./world.js');const {worldMap,localMap,drawMinimap,drawWorldMap}=await import('./maps.js');const d=Willowbrook,w={version:1,maps:structuredClone(d.maps)},t=d.tileset;
const g=new TileRPG({...d,...compileWorld(w,t)});assert.equal(worldMap(g).nodes.length,6);
w.maps.extra={name:'Extra',world:{x:30,y:46,label:'Extra'},tileset:'town',tiles:['###','#.#','###'],events:[]};w.maps.town.events.push({x:1,y:1,pass:true,to:{map:'extra',x:1,y:1}});
const next=new TileRPG({...d,...compileWorld(w,t)});assert.equal(worldMap(next).nodes.length,7);assert.equal(worldMap(next).routes.length,6);next.interact(w.maps.town.events.at(-1));assert.equal(localMap(next).tiles.length,3);
let calls=0;const art={rect(...p){assert.ok(p.every(Number.isInteger));calls++;}};drawMinimap(next,art,240);drawWorldMap(next,art,()=>{},()=>{});drawTerrain({drawImage(img,...p){assert.ok(p.every(Number.isInteger));calls++;}},next.map(),t,{atlas:{complete:true,naturalWidth:96},scenery:{complete:true,naturalWidth:96}},0,0);assert.ok(calls>0);
w.maps.extra.tiles[1]='#?#';assert.throws(()=>compileWorld(w,t));console.log('JSON world extension, validation and shared renderers passed');})();
