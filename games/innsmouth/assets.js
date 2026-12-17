/* Original raster art: 24px sprite cells, 16px terrain cells, nearest-neighbor only. */
export const atlas = new Image();
atlas.src = new URL('./atlas.png', import.meta.url).href;
export const scenery = new Image();
scenery.src = new URL('./scenery.png', import.meta.url).href;
export function createArt(ctx,ui={},spriteAtlas=atlas){
const atlas=spriteAtlas;
const p=ui.palette||['#151e2b','#394553','#777d77','#f0dfb6','#9b6950','#c69770','#5c3439','#345b68','#568b91','#a9c0b2','#485d45','#788a55','#b9a36a','#e3b66d','#70566b','#ad8290'];
const rect=(x,y,w,h,c)=>{ctx.fillStyle=p[c];ctx.fillRect(Math.round(x),Math.round(y),w,h);};
const ids=ui.sprites||{hero:0,back:1,left:2,right:3,ward:4,npc:5,sailor:5,cult:6,fish:7,keeper:8,crate:9,bell:10,door:11,ellis:5};
function cell(k,x,y,w=24,h=w){if(atlas.complete&&atlas.naturalWidth)ctx.drawImage(atlas,k%4*24,Math.floor(k/4)*24,24,24,x,y,w,h);}
function sprite(id,x,y,scale=1,step=0){
 const k=ids[id]??5,sz=24*scale;
 if(!atlas.complete||!atlas.naturalWidth)return;
 // Alternate the lower body of the original directional sprite at native pixel boundaries.
 if(step&&k<4){const sx=k%4*24,sy=Math.floor(k/4)*24,offset=step===1?1:-1;
 ctx.drawImage(atlas,sx,sy,24,18,x,y-(step===1?scale:0),sz,18*scale);
 ctx.drawImage(atlas,sx,sy+18,12,6,x+offset*scale,y+18*scale,12*scale,6*scale);
 ctx.drawImage(atlas,sx+12,sy+18,12,6,x+(12-offset)*scale,y+18*scale,12*scale,6*scale);
 }else cell(k,x,y,sz);
}
function tile(id,x,y,i,j,area){
 if(!atlas.complete||!atlas.naturalWidth)return;
 const indoor=['chapel','fishery','warehouse','crypt'].includes(area),variant=(i*17+j*31)%7;
 let k=area==='docks'?2:indoor?(variant===0?7:1):(variant===0?6:0);
 if(id==='#')k=3;
 if(area==='town'&&id!=='#'&&scenery.complete&&scenery.naturalWidth){ctx.drawImage(scenery,80,variant===0?16:0,16,16,x,y,16,16);return;}
 ctx.drawImage(atlas,k%4*24,96+Math.floor(k/4)*24,16,16,x,y,16,16);
 
 if(id==='~'){ctx.drawImage(atlas,72+(i%2)*8,72+(j%2)*8,16,16,x,y,16,16);}
}
const glyphs=Object.fromEntries("A:0E111F1111 B:1E111E111E C:0F1010100F D:1E1111111E E:1F101E101F F:1F101E1010 G:0F1013110F H:11111F1111 I:1F0404041F J:070101110E K:1112141211 L:101010101F M:111B151111 N:1119151311 O:0E1111110E P:1E111E1010 Q:0E1111150B R:1E111E1211 S:0F100E011E T:1F04040404 U:111111110E V:1111110A04 W:1111151B11 X:110A040A11 Y:110A040404 Z:1F0204081F 0:0E1315110E 1:040C04040E 2:0E1102041F 3:1E0106011E 4:12121F0202 5:1F101E011E 6:0E101E110E 7:1F01020404 8:0E110E110E 9:0E110F010E .:0000000004 ,:0000000408 !:0404040004 ?:0E11020404 /:0102040810 -:00001F0000 >:1008040810 ::0004000400".split(' ').map(v=>[v[0],v.slice(2)]));
function font(s,x,y,c){for(const ch of String(s).toUpperCase()){const bits=glyphs[ch]|| (ch===' '||ch==="'"?'0000000000':'0E11020404');for(let j=0;j<5;j++){const row=parseInt(bits.slice(j*2,j*2+2),16);for(let i=0;i<5;i++)if(row&(16>>i))rect(x+i,y+j,1,1,c);}x+=6;}}
function house(x,y){if(scenery.complete&&scenery.naturalWidth)ctx.drawImage(scenery,0,0,48,32,x,y,48,32);}
function tree(x,y){if(scenery.complete&&scenery.naturalWidth)ctx.drawImage(scenery,48,0,24,32,x-4,y-16,24,32);}
return {p,rect,sprite,tile,font,house,tree};
}
