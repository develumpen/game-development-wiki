import {createElement as el,createButton as button} from './ui.js';
import {control,number} from './resource-controls.js';

// Generic atlas selection. No knowledge of items or project mutations.
export function openSpritePicker({parent,images,cellSizes,defaultSize,base,initial,onSelect,preview}) {
    const dialog=el('dialog',parent,undefined,'sprite-picker-dialog');
    const heading=el('div',dialog,undefined,'editor-bar');
    el('h3',heading,'Choose sprite');
    button(heading,'Close',()=>dialog.close());
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    const ids=Object.keys(images);
    let source=ids.includes(initial?.image)?initial.image:ids[0];
    let size=cellSizes?.[source]||defaultSize||16;
    let selected=null;
    let generation=0;
    const controls=el('div',dialog,undefined,'editor-bar');
    control(controls,'Sprite sheet',source,next=>{
        source=next;
        size=cellSizes?.[source]||defaultSize||16;
        stride.value=size;
        load();
    },{options:ids.map(id=>[id,id])});
    const stride=number(controls,'Cell size',size,next=>{size=next;load();},1);
    const status=el('p',dialog,'Loading sprite sheet…','map-muted');
    const scroll=el('div',dialog,undefined,'sprite-picker-scroll');
    const grid=el('div',scroll,undefined,'sprite-picker-grid');
    const footer=el('div',dialog,undefined,'editor-bar');
    const chosen=el('div',footer);
    const apply=button(footer,'Assign sprite',()=>{
        if(!selected)return;
        const spec=selected;
        dialog.close();
        onSelect(spec);
    });
    apply.disabled=true;
    function choose(spec,cell){
        selected=spec;
        for(const node of grid.children)node.setAttribute('aria-pressed',String(node===cell));
        chosen.replaceChildren();
        preview?.(chosen,spec);
        apply.disabled=false;
        status.textContent='Selected: '+spec.image+' · '+spec.rect.join(', ');
    }
    async function load(){
        const token=++generation;
        selected=null;
        apply.disabled=true;
        chosen.replaceChildren();
        grid.replaceChildren();
        status.textContent='Loading sprite sheet…';
        if(!source){status.textContent='No sprite sheets available.';return;}
        try {
            const image=new Image();
            image.src=new URL(images[source],base).href;
            await image.decode();
            if(token!==generation||!dialog.isConnected)return;
            const columns=Math.floor(image.naturalWidth/size);
            const rows=Math.floor(image.naturalHeight/size);
            if(!columns||!rows){status.textContent='Cell size exceeds image dimensions.';return;}
            if(columns*rows>4096){status.textContent='Increase cell size to browse this sheet.';return;}
            status.textContent='Tap a sprite, then Assign sprite.';
            for(let y=0;y<rows;y++){
                for(let x=0;x<columns;x++){
                    const spec={image:source,rect:[x*size,y*size,size,size]};
                    const cell=el('button',grid,undefined,'sprite-picker-cell');
                    cell.type='button';
                    cell.setAttribute('aria-label','Sprite column '+(x+1)+', row '+(y+1));
                    cell.setAttribute('aria-pressed','false');
                    const canvas=el('canvas',cell);
                    canvas.width=canvas.height=48;
                    const ctx=canvas.getContext('2d');
                    ctx.imageSmoothingEnabled=false;
                    const scale=size<=48?Math.floor(48/size):48/size;
                    const extent=Math.max(1,Math.floor(size*scale));
                    const offset=Math.floor((48-extent)/2);
                    ctx.drawImage(image,x*size,y*size,size,size,offset,offset,extent,extent);
                    cell.onclick=()=>choose(spec,cell);
                    if(initial?.image===source&&initial.rect?.every((v,i)=>v===spec.rect[i]))choose(spec,cell);
                }
            }
        }catch(error){
            if(token===generation)status.textContent='Unable to load sprite sheet: '+error.message;
        }
    }
    dialog.showModal();
    load();
}
