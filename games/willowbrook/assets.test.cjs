/* Run: node games/willowbrook/assets.test.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8'));
const p=read('project.json'),a=p.presentation.animations;
assert.deepEqual(p.tilesets,read('tilesets.json'));assert.deepEqual(p.world,read('maps.json'));
const expected={
  "Outdoor_Decor_Free": {
    "cell": 16,
    "w": 112,
    "h": 192,
    "sha": "c4a82182e0c378deba5267d23fd76e0c03792b6a"
  },
  "Player": {
    "cell": 32,
    "w": 192,
    "h": 320,
    "sha": "56575c844428bb1e1b9115dfa251e556a9786440"
  },
  "Player_Actions": {
    "cell": 48,
    "w": 96,
    "h": 576,
    "sha": "13c5d7114d70a4faeb1c95705a3bed67cb7de0c4"
  },
  "Slime_Green": {
    "cell": 64,
    "w": 512,
    "h": 192,
    "sha": "352ff0e131e32a7c81e1b6e0107a641c3261d865"
  },
  "Skeleton": {
    "cell": 32,
    "w": 192,
    "h": 320,
    "sha": "0e45bc4d237480fbae147a9cfa70a057e0a9bd31"
  }
};
const crypto=require('node:crypto');
for(const [id,{cell,w,h,sha}] of Object.entries(expected)){
 const b=fs.readFileSync(path.join(__dirname,p.tilesets.images[id]));
 assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);
 assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha);
 assert.equal(p.tilesets.sheetCells[id],cell);
 for(const c of Object.values(a).filter(c=>c.image===id))for(const [x,y,rw,rh] of c.frames){assert.ok(x>=0&&y>=0&&rw>0&&rh>0&&x+rw<=w&&y+rh<=h);}
}
for(const id of ['hero','right','left','back']){assert.ok(a[id]);assert.ok(a[id+'Walk']);assert.ok(a[id+'Water']);assert.ok(a[id+'Attack']);}
assert.equal(a.left.flipX,true);assert.equal(a.leftWalk.flipX,true);
assert.equal(a.slime.image,'Slime_Green');assert.equal(a.skeleton.image,'Skeleton');
let decorations=0;for(const map of Object.values(p.world.maps))map.layers?.background?.forEach((row,y)=>row.forEach((cell,x)=>{if(cell?.image==='Outdoor_Decor_Free'){assert.equal(map.tiles[y][x],'.');assert.ok(!map.events.some(e=>e.x===x&&e.y===y));decorations++;}}));assert.ok(decorations>0);
(async()=>{const {compileProject}=await import('../engine/project.js');const {drawAnimatedSprite,animationFrame}=await import('../engine/animation.js');compileProject(p);
 const calls=[],ctx={drawImage(...v){calls.push(v.slice(1));},save(){calls.push('save');},translate(...v){calls.push(v);},scale(...v){calls.push(v);},restore(){calls.push('restore');}};
 const images={Player:{complete:true,naturalWidth:192}};
 assert.deepEqual(animationFrame(a.heroWalk,.11),[32,96,32,32]);
 assert.equal(drawAnimatedSprite(ctx,a.hero,images,80,60,0),true);assert.deepEqual(calls.pop(),[0,0,32,32,64,35,32,32]);
 assert.equal(drawAnimatedSprite(ctx,a.left,images,80,60,0),true);assert.deepEqual(calls,['save',[80,60],[-1,1],[0,32,32,32,-16,-25,32,32],'restore']);
 console.log('Willowbrook assets, frame bounds, decoration placement, and sprite anchors passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
