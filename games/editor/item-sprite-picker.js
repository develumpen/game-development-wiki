import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
export function itemSpritePicker({parent,item,project,commit,preview,base}){
    const panel=group(parent,'Item artwork','Choose a cell from an existing sprite sheet.');
    preview?.(panel,item.sprite);
    const images=project.tilesets.images;
    const ids=Object.keys(images);
    if(!ids.length)return;
    let source=item.sprite?.image||ids[0];
    let size=project.tilesets.sheetCells?.[source]||project.tilesets.tileSize;
    const select=control(panel,'Sprite sheet',source,v=>{source=v;size=project.tilesets.sheetCells?.[v]||project.tilesets.tileSize;stride.value=size;load();},{options:ids.map(id=>[id,id])});
    const stride=number(panel,'Cell size',size,v=>{size=v;paint();},1);
    const scroll=el('div',panel,undefined,'item-atlas-scroll');
    const canvas=el('canvas',scroll);canvas.style.imageRendering='pixelated';canvas.style.cursor='crosshair';
    const status=el('p',panel,'Tap a cell to assign artwork.','map-muted');
    let image;
    function paint(){
        if(!image?.naturalWidth)return;
        canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
        canvas.style.width=canvas.width*2+'px';
        const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0);
        ctx.strokeStyle='#ffffff88';
        for(let x=0;x<canvas.width;x+=size)for(let y=0;y<canvas.height;y+=size)ctx.strokeRect(x+.5,y+.5,size-1,size-1);
        if(item.sprite?.image===source){ctx.strokeStyle='#ffdc55';ctx.lineWidth=2;ctx.strokeRect(...item.sprite.rect);}
    }
    function load(){
        image=new Image();image.onload=paint;image.onerror=()=>status.textContent='Unable to load sprite sheet';image.src=new URL(images[source],base).href;
    }
    canvas.onclick=e=>{
        if(!image?.naturalWidth)return;
        const r=canvas.getBoundingClientRect();
        const x=Math.floor((e.clientX-r.left)*canvas.width/r.width/size)*size;
        const y=Math.floor((e.clientY-r.top)*canvas.height/r.height/size)*size;
        if(x<0||y<0||x+size>canvas.width||y+size>canvas.height)return;
        commit(()=>item.sprite={image:source,rect:[x,y,size,size]});
    };
    if(item.sprite)button(panel,'Clear artwork',()=>commit(()=>delete item.sprite));
    load();
}
