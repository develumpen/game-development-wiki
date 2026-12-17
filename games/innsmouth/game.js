(function(){
const d=Innsmouth,g=new TileRPG(d);let ctx,art,input,frame,last=0;
const W=192,H=160;
function text(s,x,y,c=0){ctx.fillStyle=art.p[c];ctx.font='8px monospace';ctx.textBaseline='top';ctx.fillText(s,x,y);}
function box(x,y,w,h){art.rect(x,y,w,h,0);art.rect(x+1,y+1,w-2,h-2,3);}
function wrap(s,n=36){const out=[];let line='';for(const word of s.split(' ')){if(line.length+word.length+1>n){out.push(line);line=word;}else line+=(line?' ':'')+word;}out.push(line);return out;}
function render(){const s=g.state,m=g.map();art.rect(0,0,W,H,3);text(m.name,3,2);text('HP '+s.hp+'/'+s.maxHp,137,2);
m.tiles.forEach((row,y)=>[...row].forEach((id,x)=>art.tile(id,x*12,y*12+12,x,y)));
g.events().forEach(e=>art.sprite(e.sprite,e.x*12+1,e.y*12+12));art.sprite('hero',s.x*12+1,s.y*12+12);
text('A Talk  B Bag  Select Journal',3,147);
if(g.mode==='dialog'){box(2,103,188,55);wrap(g.lines[0]).forEach((l,i)=>text(l,7,110+i*10));text('A >',166,146);}
if(g.mode==='combat'){art.rect(0,12,W,132,1);for(let i=0;i<16;i++)art.rect(i*12,85+(i%3)*2,12,2,2);art.sprite(g.enemy.name==='Cultist'?'cult':g.enemy.name==='Reef walker'?'fish':'keeper',78,24,4);box(2,93,188,65);text(g.enemy.name+' HP '+g.enemy.hp,7,98);text(g.message,7,109);g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+o,7+i*60,130));}
if(g.mode==='bag'||g.mode==='journal'||g.mode==='choice'){box(5,15,182,140);text(g.mode==='bag'?'INVENTORY':g.mode==='journal'?'JOURNAL':'CHOOSE',10,22);if(g.mode==='journal'){let y=40;for(const [id,name] of Object.entries(d.quests)){text(name,10,y);text(s.quests[id]||'Not started',10,y+11);y+=30;}text('B / Select: close',10,140);}else{g.options().forEach((o,i)=>text((g.cursor===i?'> ':'  ')+(g.mode==='bag'?d.items[o].name+' x'+g.count(o):o),10,40+i*12));if(g.mode==='bag')text('A use / B close',10,140);}}
if(g.mode==='end'||g.mode==='defeat'){box(5,35,182,90);text(g.mode==='end'?'THE BELLS FALL SILENT':'LOST IN THE FOG',14,48);text(g.mode==='end'?'Both quests complete.':'Your investigation ends.',14,65);text('Start: play again',14,100);}}
function loop(t){if(g.mode==='world'&&t-last>150){const a=['up','down','left','right'].find(k=>input.isDown(k));if(a){g.button(a);last=t;}}render();frame=requestAnimationFrame(loop);}
ConsoleWrapper.mount({title:d.title,width:W,height:H,displayWidth:480,start({canvas,input:i}){ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;input=i;art=InnsmouthArt(ctx);g.say(['INNSMOUTH, 1927','Find Mrs. Ward in the square.','A talks. B opens your bag.','Select opens your journal.']);frame=requestAnimationFrame(loop);},onButtonDown(a){g.button(a);last=performance.now();},stop(){cancelAnimationFrame(frame);}});
})();
