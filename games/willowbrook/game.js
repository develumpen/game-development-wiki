import {createChunkCache,intersects,spriteBounds,depthSort,tileBounds} from '../engine/rendering.js';
import {wanderEvents} from '../engine/wander.js';
import '../engine/rpg.js';
import '../engine/save.js';
import {drawWorldMap,drawMinimap} from '../engine/maps.js';
import {drawTerrain,loadTileImages} from '../engine/world.js';
import {compileProject,readProject} from '../engine/project.js';
const response=await fetch(new URL('./project.json',import.meta.url),{cache:'no-cache'});if(!response.ok)throw Error('Cannot load project');const defaultProject=await response.json();
import {drawAnimatedSprite} from '../engine/animation.js';
import {createArt} from './assets.js';
export function mount(container){
 const host=document.createElement('div'),file=document.createElement('input'),status=document.createElement('p');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Import game project');container.append('Import game project: ',file,status,host);let active=mountProject(host,defaultProject);
 file.onchange=async()=>{try{const p=await readProject(file.files[0]);active?.stop?.();host.replaceChildren();active=mountProject(host,p);status.textContent='Loaded '+p.scenario.title;}catch(e){status.textContent=e.message;}};
 return {stop(){active?.stop?.();}};
}
export function mountProject(container,project){
const d=compileProject(project),ui=project.presentation,tileImages=loadTileImages(d.tileset,import.meta.url);const g=new TileRPG(d),store=new RPGSaveStore(project.id==='willowbrook'?'willowbrook':'project-'+project.id);
let mapOpen=false,bagCursor=0;
let journalPage='home',journalCursor=0,journalQuest=null,journalReplay=null,journalLine=0;
let menu='title',menuCursor=0,menuNote='',slot=store.read(g),confirmAction=null;let ctx,art,input,frame,last=0,walk=0,toolPose=null,battlePose=null;
const terrainCache=createChunkCache(),debug=document.createElement('details'),metrics=document.createElement('pre'),summary=document.createElement('summary');summary.textContent='Rendering diagnostics';debug.append(summary,metrics);container.append(debug);let fps=0;
const W=240,H=160,T=d.tileset.tileSize; const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function text(s,x,y,c=0){ctx.fillStyle=art.p[c];art.font(s,x,y,c);}
function box(x,y,w,h){art.rect(x,y,w,h,0);art.rect(x+1,y+1,w-2,h-2,12);art.rect(x+3,y+3,w-6,h-6,3);}
function wrap(s,n=36){const out=[];let line='';for(const word of s.split(' ')){if(line.length+word.length+1>n){out.push(line);line=word;}else line+=(line?' ':'')+word;}out.push(line);return out;}
function openMenu(kind){toolPose=null;battlePose=null;menu=kind;menuCursor=0;menuNote='';confirmAction=null;slot=store.read(g);}
function intro(){menu=null;toolPose=null;battlePose=null;walk=0;g.reset();g.say(ui.intro.length?ui.intro:[d.title]);}
function menuOptions(){
 if(menu==='confirm')return ['No','Yes'];
 if(menu==='title')return slot.status==='ready'?['Continue','New game']:['New game'];
 if(menu==='ending')return ['Load game','New game','Back'];
 return ['Resume','Save game','Load game','Journal'];
}
function menuAction(action){
 if(action==='Resume'||action==='Back'){menu=null;return;}
 if(action==='Journal'){menu=null;openJournal();return;}
 if(action==='New game'){intro();return;}
 if(action==='Continue'||action==='Load game'){
 const load=()=>{const result=store.load(g);slot=result;if(result.status==='ready'){menu=null;walk=0;toolPose=null;battlePose=null;}else menuNote=result.status==='empty'?'No saved game.':result.message;};
 if(action==='Load game'&&slot.status==='ready'&&g.mode==='world'){confirmAction={kind:'load',run:load,back:menu};menu='confirm';menuCursor=0;menuNote='';}else load();
 return;
 }
 if(action==='Save game'){
 const save=()=>{const result=store.save(g);slot=store.read(g);menuNote=result.status==='ready'?'Game saved.':result.message;};
 if(slot.status!=='empty'){confirmAction={kind:'save',run:save,back:menu};menu='confirm';menuCursor=0;menuNote='';}else save();
 }
}
function openJournal(){g.button('select');journalPage='home';journalCursor=0;journalQuest=null;journalReplay=null;journalLine=0;}
function journalRows(){
 if(journalPage==='home')return ['Quests','Defeated enemies'];
 if(journalPage==='quests')return Object.keys(d.quests);
 if(journalPage==='quest'){const q=g.questDetails(journalQuest);return ['Hint',...q.conversations.map((_,i)=>i)];}
 return [];
}
function journalBack(){
 if(journalPage==='home'){g.button('b');return;}
 if(journalPage==='quests'||journalPage==='enemies'){journalCursor=journalPage==='enemies'?1:0;journalPage='home';return;}
 if(journalPage==='quest'){journalPage='quests';journalCursor=Object.keys(d.quests).indexOf(journalQuest);return;}
 journalPage='quest';journalCursor=0;
}
function journalButton(a){
 if(a==='select'){g.button('select');return;}
 if(a==='b'){journalBack();return;}
 if(journalPage==='replay'){
 const n=journalReplay.lines.length;
 if(a==='a'||a==='right'||a==='down'){if(journalLine+1<n)journalLine++;else journalBack();}
 if(a==='left'||a==='up')journalLine=Math.max(0,journalLine-1);
 return;
 }
 if(journalPage==='hint'||journalPage==='enemies'){if(a==='a')journalBack();return;}
 const rows=journalRows();
 if(a==='up'||a==='down'){journalCursor=(journalCursor+(a==='up'?-1:1)+rows.length)%Math.max(rows.length,1);return;}
 if(a!=='a'||!rows.length)return;
 const selected=rows[journalCursor];
 if(journalPage==='home'){journalPage=selected==='Quests'?'quests':'enemies';journalCursor=0;}
 else if(journalPage==='quests'){journalQuest=selected;journalPage='quest';journalCursor=0;}
 else if(journalPage==='quest'){if(selected==='Hint')journalPage='hint';else{journalReplay=g.questDetails(journalQuest).conversations[selected];journalLine=0;journalPage='replay';}}
}
function drawJournal(){
 box(5,15,230,140);
 const q=journalQuest?g.questDetails(journalQuest):null;
 const title=journalPage==='enemies'?'DEFEATED ENEMIES':journalPage==='quests'?'QUESTS':journalPage==='quest'?'QUEST RECORD':journalPage==='hint'?'QUEST HINT':journalPage==='replay'?'CONVERSATION':'JOURNAL';
 text(title,10,22);
 function line(s,x,y,c=0){text(String(s).slice(0,Math.floor((230-x)/6)),x,y,c);}
 function list(rows,y,step,max){const start=Math.max(0,Math.min(journalCursor-Math.floor(max/2),rows.length-max));rows.slice(start,start+max).forEach((row,i)=>line((start+i===journalCursor?'> ':'  ')+row,10,y+i*step));if(start>0||start+max<rows.length)text((journalCursor+1)+'/'+rows.length,190,22);}
 if(journalPage==='home')list(journalRows(),45,18,5);
 if(journalPage==='quests')Object.keys(d.quests).forEach((id,i)=>{const r=g.questDetails(id);line((i===journalCursor?'> ':'  ')+r.name,10,42+i*32);line(r.status,22,53+i*32);});
 if(journalPage==='quest'){
 line(q.name,10,35);line(q.status,10,45);
 list(['Current hint',...q.conversations.map(x=>x.title)],61,12,6);
 if(!q.conversations.length)text('No recorded conversations.',10,82);
 }
 if(journalPage==='hint'){line(q.name,10,35);wrap(q.hint,35).forEach((l,i)=>text(l,10,52+i*10));}
 if(journalPage==='replay'){
 line(journalReplay.title,10,35);line(d.maps[journalReplay.map].name,10,45);
 wrap(journalReplay.lines[journalLine],35).forEach((l,i)=>text(l,10,65+i*10));
 text((journalLine+1)+'/'+journalReplay.lines.length,10,125);
 }
 if(journalPage==='enemies'){
 const records=g.enemyRecords(),total=records.reduce((n,e)=>n+e.count,0);text('TOTAL DEFEATED: '+total,10,35);
 if(!records.length)text('No enemies defeated yet.',10,58);
 const start=Math.max(0,Math.min(journalCursor,records.length-3));
 records.slice(start,start+3).forEach((e,i)=>{const y=48+i*29;sprite(e.id,10,y-2);line(e.name+' X'+e.count,40,y);line('HP '+e.hp+'  ATK '+e.attack,40,y+11);});
 }
 text(journalPage==='replay'?'A NEXT  LEFT PREV  B BACK':'A SELECT  B BACK',10,142);
}
function bagRows(){return ['World map',...g.options()];}
function handleButton(a){
 if(menu){
 if(a==='b'||a==='start'){
 if(menu==='confirm'){menu=confirmAction.back;confirmAction=null;menuCursor=0;}
 else if(menu!=='title')menu=null;
 return;
 }
 const opts=menuOptions();
 if(a==='up'||a==='down'){menuCursor=(menuCursor+(a==='up'?-1:1)+opts.length)%opts.length;return;}
 if(a!=='a')return;
 if(menu==='confirm'){const pending=confirmAction,yes=menuCursor===1;menu=pending.back;confirmAction=null;menuCursor=0;if(yes)pending.run();return;}
 menuAction(opts[menuCursor]);return;
 }
 if(mapOpen){if(a==='b'||a==='a')mapOpen=false;return;}
 if(g.mode==='bag'){
 const rows=bagRows();
 if(a==='up'||a==='down'){bagCursor=(bagCursor+(a==='up'?-1:1)+rows.length)%rows.length;return;}
 if(a==='a'){if(bagCursor===0)mapOpen=true;else{g.cursor=bagCursor-1;g.button('a');bagCursor=Math.min(bagCursor,bagRows().length-1);}return;}
 if(a==='b'){g.button('b');return;}
 return;
 }
 if(g.mode==='world'&&a==='b'){bagCursor=0;g.button(a);return;}
 if(g.mode==='journal'){if(journalPage==='enemies'&&(a==='up'||a==='down')){journalCursor=clamp(journalCursor+(a==='up'?-1:1),0,Math.max(0,g.enemyRecords().length-3));return;}journalButton(a);return;}
 if(a==='select'&&g.mode==='world'){openJournal();return;}
 if(a==='start'&&(g.mode==='world'||g.mode==='end'||g.mode==='defeat')){openMenu(g.mode==='world'?'pause':'ending');return;}
 if(a==='a'&&g.mode==='world'&&!g.nearbyEvent()){
 const id=heroDirection()+'Water',s=g.state,x=Math.round(s.x)+g.facing[0],y=Math.round(s.y)+g.facing[1];
 if(ui.animations?.[id]&&g.map().tiles[y]?.[x]==='F'){toolPose={id,start:last};return;}
 }
 if(a==='a'&&g.mode==='combat'&&g.options()[g.cursor]==='Attack'&&ui.animations?.rightAttack)battlePose={start:last,enemy:g.enemyId};
 g.button(a);
}
function drawMenu(){
 box(5,15,230,140);
 text(menu==='title'?d.title:menu==='confirm'?(confirmAction.kind==='save'?'OVERWRITE SAVE?':'LOAD SAVED GAME?'):menu==='ending'?'GAME OVER':'PAUSED',10,22);
 if(menu==='confirm')text(confirmAction.kind==='save'?'Replace your previous save?':'Unsaved progress will be lost.',10,35);
 else if(slot.status==='ready'){text('SAVE: '+d.maps[slot.snapshot.state.map].name,10,35);text('HP '+slot.snapshot.state.hp+'/'+slot.snapshot.state.maxHp,10,44);}
 else text(slot.status==='empty'?'NO SAVED GAME':'SAVE UNAVAILABLE',10,35);
 menuOptions().forEach((o,i)=>text((i===menuCursor?'> ':'  ')+o,10,58+i*13));
 if(menuNote)wrap(menuNote,35).forEach((l,i)=>text(l,10,115+i*8));
 text(menu==='title'?'A CONFIRM':'A CONFIRM  B BACK',10,142);
}
function heroDirection(){return g.facing[1]<0?'back':g.facing[1]>0?'hero':g.facing[0]<0?'left':'right';}
function sprite(id,x,y,scale=1,seconds=last/1000){drawAnimatedSprite(ctx,ui.animations?.[id],tileImages,x+12*scale,y+24*scale,seconds,scale);}
function at(id,x,y,scale=1,seconds=last/1000){drawAnimatedSprite(ctx,ui.animations?.[id],tileImages,x,y,seconds,scale);}
function render(){if(Object.values(tileImages).some(i=>!i.complete||!i.naturalWidth)){art.rect(0,0,W,H,0);text(Object.values(tileImages).every(i=>i.complete)?'ASSET LOAD FAILED':'LOADING ART',12,74,3);return;}const s=g.state,m=g.map();art.rect(0,0,W,H,3);text(m.name,3,2);text('HP '+s.hp+'/'+s.maxHp,180,2);
const cx=clamp(Math.round((s.x+.5)*T-W/2),0,Math.max(0,m.tiles[0].length*T-W));
const cy=clamp(Math.round((s.y+.5)*T-65),0,Math.max(0,m.tiles.length*T-130));
ctx.save();ctx.beginPath();ctx.rect(0,12,W,130);ctx.clip();
const view={x:cx,y:cy,w:W,h:130},queue=[];
const stats=terrainCache.draw(ctx,m,T,view,12,(target,v)=>drawTerrain(target,m,d.tileset,tileImages,v.x,v.y,0,{objects:false,foreground:false},v));
drawTerrain(ctx,m,d.tileset,tileImages,cx,cy,12,{background:false,foreground:false},view,queue);
const direction=heroDirection(),watering=g.mode==='world'&&toolPose&&last-toolPose.start<400;
const walking=walk>0&&ui.animations?.[direction+'Walk'];
const heroId=watering?toolPose.id:walking?direction+'Walk':direction;
const entities=[...g.events().map(e=>({...e,...g.motion.get(e)})),{x:s.x,y:s.y,sprite:heroId,player:true}];
let visibleEntities=0;
for(const o of entities){const wx=Math.round((o.x+.5)*T),wy=Math.round((o.y+1)*T);if(!intersects(spriteBounds(ui.animations?.[o.sprite],wx,wy),view))continue;visibleEntities++;queue.push({depth:wy,draw:()=>{const x=Math.round((o.x+.5)*T-cx),y=Math.round((o.y+1)*T+12-cy);if(o.sprite==='door'){ctx.fillStyle='#f4d58b';ctx.fillRect(x-4,y-8,8,2);ctx.fillRect(x-2,y-6,4,2);ctx.fillRect(x-1,y-4,2,2);return;}at(o.sprite,x,y,1,o.player?(watering?(last-toolPose.start)/1000:walking?walk:last/1000):last/1000);}});}
for(const item of depthSort(queue))item.draw();
drawTerrain(ctx,m,d.tileset,tileImages,cx,cy,12,{background:false,objects:false},view);
if(debug.open){const b=tileBounds(view,T,m.tiles[0].length,m.tiles.length),n=(b.x1-b.x0)*(b.y1-b.y0);metrics.textContent='FPS (smoothed): '+Math.round(fps)+'\nVisible tiles: '+n+' / '+m.tiles.length*m.tiles[0].length+'\nEntities: '+visibleEntities+' / '+entities.length+'\nChunk draws: '+stats.draws+' | hits: '+stats.hits+' | builds: '+stats.misses+'\nPrefetched: '+stats.prefetched+' | cached: '+stats.chunks;
ctx.strokeStyle='#ffcc00';ctx.lineWidth=1;for(let j=b.y0;j<b.y1;j++)for(let i=b.x0;i<b.x1;i++)if(d.tileset.tiles[m.tiles[j][i]]?.solid)ctx.strokeRect(i*T-cx+.5,j*T+12-cy+.5,T-1,T-1);}
ctx.restore();
if(g.mode==='world'&&!menu)drawMinimap(g,art,W);
art.rect(0,142,W,18,0);text(g.mode==='world'&&g.nearbyEvent()?'A INTERACT B BAG START MENU':'A TALK B BAG START MENU',3,148,3);

const attacking=battlePose&&battlePose.enemy===g.enemyId&&last-battlePose.start<400;
if(g.mode==='combat'||(g.mode==='dialog'&&attacking&&g.enemy?.hp<=0)){
 art.rect(0,12,W,132,1);for(let i=0;i<20;i++)art.rect(i*12,85+(i%3)*2,12,2,2);
 if(ui.animations?.right)at(attacking?'rightAttack':'right',58,86,2,attacking?(last-battlePose.start)/1000:last/1000);
 at(g.enemyId,171,86,3);
 if(g.mode==='combat'){box(2,93,236,65);text(g.enemy.name+' HP '+g.enemy.hp,7,98);wrap(g.message,36).forEach((l,i)=>text(l,7,109+i*8));g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,7+i*76,130));}
}
if(g.mode==='dialog'){box(2,103,236,55);wrap(g.lines[0]).forEach((l,i)=>text(l,7,110+i*10));text('A >',214,146);}
if(g.mode==='journal')drawJournal();
if(g.mode==='bag'){box(5,15,230,140);text('INVENTORY',10,22);const rows=bagRows(),start=Math.max(0,bagCursor-7);rows.slice(start,start+8).forEach((o,i)=>text((start+i===bagCursor?'> ':'  ')+(o==='World map'?o:d.items[o].name+' x'+g.count(o)),10,40+i*12));text('A use / B close',10,140);}
if(g.mode==='choice'){box(5,15,230,140);text('CHOOSE',10,22);g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,10,40+i*12));}
if(mapOpen)drawWorldMap(g,art,box,text,W);
if(g.mode==='end'||g.mode==='defeat'){box(5,35,230,90);text(g.mode==='end'?ui.ending:ui.defeat,14,48);text(g.mode==='end'?ui.endingText:ui.defeatText,14,65);text('Start: load or new game',14,100);}
if(menu)drawMenu();}
function loop(t){const dt=last?Math.min((t-last)/1000,0.05):0;if(last&&t>last)fps=fps?fps*.9+1000/(t-last)*.1:1000/(t-last);last=t;
const dx=Number(input.isDown('right'))-Number(input.isDown('left')),dy=Number(input.isDown('down'))-Number(input.isDown('up'));
const x=g.state.x,y=g.state.y,map=g.state.map;if(!menu){g.updateMovement(dx,dy,dt);if(g.mode==='world')wanderEvents(g,dt);}if(map===g.state.map&&Math.hypot(x-g.state.x,y-g.state.y)>0.001){walk+=dt;toolPose=null;}else{walk=0;if(map!==g.state.map)toolPose=null;}render();frame=requestAnimationFrame(loop);}
return ConsoleWrapper.mount({title:d.title,width:W,height:H,displayWidth:544,start({canvas,input:i}){ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;input=i;art=createArt(ctx,ui);frame=requestAnimationFrame(loop);},onButtonDown(a){handleButton(a);},stop(){cancelAnimationFrame(frame);terrainCache.clear();debug.remove();}},{container});
}
