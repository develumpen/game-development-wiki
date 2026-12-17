/* Run: node games/editor/map-model.test.cjs */
const assert=require('node:assert/strict');
(async()=>{
  const {cellLine,floodCells,layerValue,writeCell}=await import('./map-model.js');
  const {compileProject,}=await import('../engine/project.js');
  const {blockedTile}=await import('../engine/world.js');
  const p=require('../willowbrook/project.json'), m=p.world.maps.town;
  assert.deepEqual(cellLine([0,0],[4,2]),[[0,0],[1,1],[2,1],[3,2],[4,2]]);
  assert.deepEqual(cellLine([4,2],[0,0]).at(-1),[0,0]);
  const sample={tiles:['...','.#.','...']};
  assert.equal(floodCells(sample,'terrain',0,0).length,8);
  writeCell(sample,'terrain',1,1,'.');assert.equal(floodCells(sample,'terrain',0,0).length,9);
  const original=m.tiles[1][1],spec={image:'scenery',rect:[80,0,16,16]};
  writeCell(m,'background',1,1,spec);writeCell(m,'objects',1,1,spec);writeCell(m,'foreground',1,1,spec);
  spec.rect[0]=0;assert.equal(layerValue(m,'background',1,1).rect[0],80);
  assert.equal(m.tiles[1][1],original);
  writeCell(m,'collision',1,1,false);assert.equal(blockedTile(m,p.tilesets,1,1),false);
  writeCell(m,'collision',1,1,true);assert.equal(blockedTile(m,p.tilesets,1,1),true);
  writeCell(m,'collision',1,1,null);assert.equal(blockedTile(m,p.tilesets,1,1),!!p.tilesets.tiles[original].solid);
  writeCell(m,'objects',1,1,null);assert.equal(layerValue(m,'objects',1,1),null);
  compileProject(JSON.parse(JSON.stringify(p)));
  console.log('Map editing, independent layers, collision overrides and project round-trip passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
