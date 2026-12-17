import {animationFrame} from '../engine/animation.js';
export function animationEditor({body,p,base,checkpoint}){
 const clips=p.presentation.animations||={};const el=(tag,parent,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 const bar=el('div',body),select=el('select',bar),add=el('button',bar,'New clip'),panel=el('div',body);
 function refresh(id){select.replaceChildren();for(const k of Object.keys(clips)){const o=el('option',select,k);o.value=k;}select.value=id||Object.keys(clips)[0];draw();}
 add.onclick=()=>{const id=prompt('Animation ID');if(!id||Object.hasOwn(clips,id)||! /^[a-zA-Z0-9_-]+$/.test(id))return;checkpoint();clips[id]={image:Object.keys(p.tilesets.images)[0],frames:[],fps:4,drawSize:[32,32]};refresh(id);};
 select.onchange=draw;
 function draw(){panel.replaceChildren();const c=clips[select.value];if(!c)return;
 const controls=el('div',panel);controls.className='editor-bar';
 const source=el('select',controls);for(const id of Object.keys(p.tilesets.images)){el('option',source,id).value=id;}source.value=c.image;
 source.onchange=()=>{checkpoint();c.image=source.value;c.frames=[];draw();};
 function number(label,value,fn){const l=el('label',controls,label),i=el('input',l);i.type='number';i.min=1;i.max=512;i.value=value;i.onchange=()=>{const n=Number(i.value);if(n>0&&n<=512)fn(n);};return i;}
 let w=p.tilesets.sheetCells?.[c.image]||32,h=w;
 number('Frame width',w,n=>{w=n;paint();});number('Frame height',h,n=>{h=n;paint();});number('FPS',c.fps,n=>{checkpoint();c.fps=n;});number('Draw width',c.drawSize?.[0]||w,n=>{checkpoint();(c.drawSize||=[w,h])[0]=n;});number('Draw height',c.drawSize?.[1]||h,n=>{checkpoint();(c.drawSize||=[w,h])[1]=n;});
 el('p',panel,'Click cells on the sheet to append frames in playback order.');const scroll=el('div',panel);scroll.style.overflow='auto';scroll.style.maxHeight='420px';const sheet=el('canvas',scroll),preview=el('canvas',panel),timeline=el('div',panel);timeline.className='editor-bar';preview.width=128;preview.height=128;preview.style.width='256px';preview.style.imageRendering=sheet.style.imageRendering='pixelated';sheet.style.cursor='crosshair';
 const img=new Image();img.onload=paint;img.src=new URL(p.tilesets.images[c.image],base).href;
 function paint(){if(!img.naturalWidth)return;sheet.width=img.naturalWidth;sheet.height=img.naturalHeight;sheet.style.width=sheet.width*2+'px';const g=sheet.getContext('2d');g.drawImage(img,0,0);g.strokeStyle='#ffffff70';for(let x=0;x<sheet.width;x+=w)for(let y=0;y<sheet.height;y+=h)g.strokeRect(x+.5,y+.5,w-1,h-1);c.frames.forEach((r,i)=>{g.strokeStyle='#ffdc55';g.strokeRect(r[0]+.5,r[1]+.5,r[2]-1,r[3]-1);});}
 function frames(){timeline.replaceChildren();c.frames.forEach((r,i)=>{const group=el('div',timeline);const tile=el('canvas',group);tile.width=r[2];tile.height=r[3];tile.style.width=r[2]*2+'px';tile.style.imageRendering='pixelated';if(img.complete&&img.naturalWidth)tile.getContext('2d').drawImage(img,...r,0,0,r[2],r[3]);for(const [label,delta] of [['←',-1],['→',1],['Remove',0]]){const b=el('button',group,label);b.onclick=()=>{if(delta&&(i+delta<0||i+delta>=c.frames.length))return;checkpoint();const [f]=c.frames.splice(i,1);if(delta)c.frames.splice(i+delta,0,f);frames();paint();};}});}
 sheet.onclick=e=>{const r=sheet.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*sheet.width/r.width/w)*w,y=Math.floor((e.clientY-r.top)*sheet.height/r.height/h)*h;if(x+w>sheet.width||y+h>sheet.height)return;checkpoint();c.frames.push([x,y,w,h]);frames();paint();};
 img.addEventListener('load',frames);frames();const g=preview.getContext('2d');function tick(t){if(!preview.isConnected)return;g.clearRect(0,0,128,128);const r=animationFrame(c,t/1000);if(r&&img.complete&&img.naturalWidth){g.imageSmoothingEnabled=false;const [dw,dh]=c.drawSize||r.slice(2);g.drawImage(img,...r,64-dw/2,64-dh/2,dw,dh);}requestAnimationFrame(tick);}requestAnimationFrame(tick);
 }
 refresh();
}
