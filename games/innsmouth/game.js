import '../engine/rpg.js';
import '../engine/save.js';
import './data.js';
import {worldMap,localMap} from '../engine/maps.js';
import {atlas,scenery,createArt} from './assets.js';
export function mount(container){
const d=Innsmouth,g=new TileRPG(d),store=new RPGSaveStore('innsmouth');
let mapOpen=false,bagCursor=0;
let journalPage='home',journalCursor=0,journalQuest=null,journalReplay=null,journalLine=0;
let menu='title',menuCursor=0,menuNote='',slot=store.read(g),confirmAction=null;let ctx,art,input,frame,last=0,walk=0,phase=0;
const W=240,H=160,T=16; const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function text(s,x,y,c=0){ctx.fillStyle=art.p[c];art.font(s,x,y,c);}
function box(x,y,w,h){art.rect(x,y,w,h,0);art.rect(x+1,y+1,w-2,h-2,12);art.rect(x+3,y+3,w-6,h-6,3);}
function wrap(s,n=36){const out=[];let line='';for(const word of s.split(' ')){if(line.length+word.length+1>n){out.push(line);line=word;}else line+=(line?' ':'')+word;}out.push(line);return out;}
function openMenu(kind){menu=kind;menuCursor=0;menuNote='';confirmAction=null;slot=store.read(g);}
function intro(){menu=null;g.reset();g.say(['INNSMOUTH, 1927','Find Mrs. Ward in the square.','A talks. B opens your bag.','Start saves. Select opens journal.']);}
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
 const load=()=>{const result=store.load(g);slot=result;if(result.status==='ready'){menu=null;walk=0;phase=0;}else menuNote=result.status==='empty'?'No saved game.':result.message;};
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
 records.slice(start,start+3).forEach((e,i)=>{const y=48+i*29;art.sprite(e.id,10,y-2);line(e.name+' X'+e.count,40,y);line('HP '+e.hp+'  ATK '+e.attack,40,y+11);});
 }
 text(journalPage==='replay'?'A NEXT  LEFT PREV  B BACK':'A SELECT  B BACK',10,142);
}
function bagRows(){return ['World map',...g.options()];}
function drawMinimap(){
 const m=localMap(g),scale=2,w=m.tiles[0].length*scale,h=m.tiles.length*scale,x=W-w-5,y=16;
 art.rect(x-2,y-2,w+4,h+4,0);art.rect(x-1,y-1,w+2,h+2,12);
 m.tiles.forEach((row,j)=>[...row].forEach((t,i)=>art.rect(x+i*scale,y+j*scale,scale,scale,t==='~'?7:m.solid.includes(t)?1:2)));
 for(const o of m.markers)art.rect(x+o.x*scale,y+o.y*scale,2,2,o.kind==='exit'?11:o.kind==='enemy'?6:13);
 const px=x+Math.round(m.player.x*scale),py=y+Math.round(m.player.y*scale);
 art.rect(px-1,py-1,4,4,0);art.rect(px,py,2,2,3);
}
function drawWorldMap(){
 box(2,12,236,146);text('WORLD MAP',8,18);text('N',222,18);
 const {nodes,routes}=worldMap(g),byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
 for(const route of routes){
 const a=byId[route.from],b=byId[route.to],x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
 // Orthogonal schematic routes, dotted when locked.
 for(let i=0;i<=dx;i+=3)if(route.open||i%6===0)art.rect(x+i,a.y,3,2,route.open?10:6);
 for(let i=0;i<=dy;i+=3)if(route.open||i%6===0)art.rect(b.x,y+i,2,3,route.open?10:6);
 }
 for(const n of nodes){
 art.rect(n.x-5,n.y-5,11,11,n.current?6:0);art.rect(n.x-3,n.y-3,7,7,n.current?13:11);
 const labelX=clamp(n.x-Math.floor(n.label.length*6/2),6,234-n.label.length*6);
 text(n.label,labelX,n.y+8);
 }
 art.rect(8,136,5,5,13);text('YOU',16,135);art.rect(49,137,8,2,10);text('OPEN',60,135);art.rect(100,137,3,2,6);art.rect(106,137,3,2,6);text('LOCKED',113,135);text('B BACK',190,146);
}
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
 g.button(a);
}
function drawMenu(){
 box(5,15,230,140);
 text(menu==='title'?'THE BELLS OF INNSMOUTH':menu==='confirm'?(confirmAction.kind==='save'?'OVERWRITE SAVE?':'LOAD SAVED GAME?'):menu==='ending'?'GAME OVER':'PAUSED',10,22);
 if(menu==='confirm')text(confirmAction.kind==='save'?'Replace your previous save?':'Unsaved progress will be lost.',10,35);
 else if(slot.status==='ready'){text('SAVE: '+d.maps[slot.snapshot.state.map].name,10,35);text('HP '+slot.snapshot.state.hp+'/'+slot.snapshot.state.maxHp,10,44);}
 else text(slot.status==='empty'?'NO SAVED GAME':'SAVE UNAVAILABLE',10,35);
 menuOptions().forEach((o,i)=>text((i===menuCursor?'> ':'  ')+o,10,58+i*13));
 if(menuNote)wrap(menuNote,35).forEach((l,i)=>text(l,10,115+i*8));
 text(menu==='title'?'A CONFIRM':'A CONFIRM  B BACK',10,142);
}
function render(){if(!atlas.complete||!atlas.naturalWidth||!scenery.complete||!scenery.naturalWidth){art.rect(0,0,W,H,0);text(atlas.complete&&scenery.complete?'ASSET LOAD FAILED':'LOADING ART',12,74,3);return;}const s=g.state,m=g.map();art.rect(0,0,W,H,3);text(m.name,3,2);text('HP '+s.hp+'/'+s.maxHp,180,2);
const cx=clamp(Math.round((s.x+.5)*T-W/2),0,Math.max(0,m.tiles[0].length*T-W));
const cy=clamp(Math.round((s.y+.5)*T-65),0,Math.max(0,m.tiles.length*T-130));
ctx.save();ctx.beginPath();ctx.rect(0,12,W,130);ctx.clip();
m.tiles.forEach((row,y)=>[...row].forEach((id,x)=>art.tile(id,x*T-cx,y*T+12-cy,x,y,s.map)));
m.tiles.forEach((row,y)=>[...row].forEach((id,x)=>{if(id==='H'&&row[x-1]!=='H'&&m.tiles[y-1]?.[x]!=='H')art.house(x*T-cx,y*T+12-cy);if(id==='T')art.tree(x*T-cx,y*T+12-cy);}));
const heroId=g.facing[1]<0?'back':g.facing[1]>0?'hero':g.facing[0]<0?'left':'right';
const entities=[...g.events(),{x:s.x,y:s.y,sprite:heroId,player:true}].sort((a,b)=>a.y-b.y);
for(const o of entities){const x=Math.round((o.x+.5)*T-cx),y=Math.round((o.y+1)*T+12-cy);if(o.player){art.rect(x-5,y-2,10,2,1);}art.sprite(o.sprite,x-12,y-24,1,o.player?phase:0);}
ctx.restore();
if(g.mode==='world'&&!menu)drawMinimap();
art.rect(0,142,W,18,0);text(g.mode==='world'&&g.nearbyEvent()?'A INTERACT B BAG START MENU':'A TALK B BAG START MENU',3,148,3);

if(g.mode==='dialog'){box(2,103,236,55);wrap(g.lines[0]).forEach((l,i)=>text(l,7,110+i*10));text('A >',214,146);}
if(g.mode==='combat'){art.rect(0,12,W,132,1);for(let i=0;i<20;i++)art.rect(i*12,85+(i%3)*2,12,2,2);art.sprite(g.enemyId,84,14,3);box(2,93,236,65);text(g.enemy.name+' HP '+g.enemy.hp,7,98);wrap(g.message,36).forEach((l,i)=>text(l,7,109+i*8));g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,7+i*76,130));}
if(g.mode==='journal')drawJournal();
if(g.mode==='bag'){box(5,15,230,140);text('INVENTORY',10,22);const rows=bagRows(),start=Math.max(0,bagCursor-7);rows.slice(start,start+8).forEach((o,i)=>text((start+i===bagCursor?'> ':'  ')+(o==='World map'?o:d.items[o].name+' x'+g.count(o)),10,40+i*12));text('A use / B close',10,140);}
if(g.mode==='choice'){box(5,15,230,140);text('CHOOSE',10,22);g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,10,40+i*12));}
if(mapOpen)drawWorldMap();
if(g.mode==='end'||g.mode==='defeat'){box(5,35,230,90);text(g.mode==='end'?'THE BELLS FALL SILENT':'LOST IN THE FOG',14,48);text(g.mode==='end'?'Both quests complete.':'Your investigation ends.',14,65);text('Start: load or new game',14,100);}
if(menu)drawMenu();}
function loop(t){const dt=last?Math.min((t-last)/1000,0.05):0;last=t;
const dx=Number(input.isDown('right'))-Number(input.isDown('left')),dy=Number(input.isDown('down'))-Number(input.isDown('up'));
const x=g.state.x,y=g.state.y,map=g.state.map;if(!menu)g.updateMovement(dx,dy,dt);if(map===g.state.map&&Math.hypot(x-g.state.x,y-g.state.y)>0.001){walk+=dt;phase=[0,1,0,2][Math.floor(walk*10)%4];}else{walk=0;phase=0;}render();frame=requestAnimationFrame(loop);}
return ConsoleWrapper.mount({title:d.title,width:W,height:H,displayWidth:544,start({canvas,input:i}){ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;input=i;art=createArt(ctx);frame=requestAnimationFrame(loop);},onButtonDown(a){handleButton(a);},stop(){cancelAnimationFrame(frame);}},{container});
}
