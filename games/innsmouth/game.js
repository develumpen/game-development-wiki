import '../engine/rpg.js';
import '../engine/save.js';
import './data.js';
import {atlas,scenery,createArt} from './assets.js';
export function mount(container){
const d=Innsmouth,g=new TileRPG(d),store=new RPGSaveStore('innsmouth');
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
 if(action==='Journal'){menu=null;g.button('select');return;}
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
art.rect(0,142,W,18,0);text(g.mode==='world'&&g.nearbyEvent()?'A INTERACT B BAG START MENU':'A TALK B BAG START MENU',3,148,3);

if(g.mode==='dialog'){box(2,103,236,55);wrap(g.lines[0]).forEach((l,i)=>text(l,7,110+i*10));text('A >',214,146);}
if(g.mode==='combat'){art.rect(0,12,W,132,1);for(let i=0;i<20;i++)art.rect(i*12,85+(i%3)*2,12,2,2);art.sprite(g.enemyId,84,14,3);box(2,93,236,65);text(g.enemy.name+' HP '+g.enemy.hp,7,98);wrap(g.message,36).forEach((l,i)=>text(l,7,109+i*8));g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,7+i*76,130));}
if(g.mode==='bag'||g.mode==='journal'||g.mode==='choice'){box(5,15,230,140);text(g.mode==='bag'?'INVENTORY':g.mode==='journal'?'JOURNAL':'CHOOSE',10,22);if(g.mode==='journal'){let y=40;for(const [id,name] of Object.entries(d.quests)){text(name,10,y);text(s.quests[id]||'Not started',10,y+11);y+=30;}text('B / Select: close',10,140);}else{g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+(g.mode==='bag'?d.items[o].name+' x'+g.count(o):o),10,40+i*12));if(g.mode==='bag')text('A use / B close',10,140);}}
if(g.mode==='end'||g.mode==='defeat'){box(5,35,230,90);text(g.mode==='end'?'THE BELLS FALL SILENT':'LOST IN THE FOG',14,48);text(g.mode==='end'?'Both quests complete.':'Your investigation ends.',14,65);text('Start: load or new game',14,100);}
if(menu)drawMenu();}
function loop(t){const dt=last?Math.min((t-last)/1000,0.05):0;last=t;
const dx=Number(input.isDown('right'))-Number(input.isDown('left')),dy=Number(input.isDown('down'))-Number(input.isDown('up'));
const x=g.state.x,y=g.state.y,map=g.state.map;if(!menu)g.updateMovement(dx,dy,dt);if(map===g.state.map&&Math.hypot(x-g.state.x,y-g.state.y)>0.001){walk+=dt;phase=[0,1,0,2][Math.floor(walk*10)%4];}else{walk=0;phase=0;}render();frame=requestAnimationFrame(loop);}
return ConsoleWrapper.mount({title:d.title,width:W,height:H,displayWidth:544,start({canvas,input:i}){ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;input=i;art=createArt(ctx);frame=requestAnimationFrame(loop);},onButtonDown(a){handleButton(a);},stop(){cancelAnimationFrame(frame);}},{container});
}
