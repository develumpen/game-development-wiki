import {createElement as el,createButton as button} from './ui.js';
import {group,control,number} from './resource-controls.js';
export function tilesetEditor({parent,record,project,commit,preview}){
    const set=record.value, tileset=project.tilesets;
    function sprite(panel,spec){
        preview?.(panel,spec);
        control(panel,'Sprite sheet',spec.image,v=>commit(()=>spec.image=v),{options:Object.keys(tileset.images).map(id=>[id,id])});
        ['Source X','Source Y','Width','Height'].forEach((label,i)=>number(panel,label,spec.rect[i],v=>commit(()=>spec.rect[i]=v),i<2?0:1));
    }
    sprite(group(parent,'Base floor'),set.floor);
    const terrain=group(parent,'Terrain definitions');
    for(const [code,tile] of Object.entries(tileset.tiles)){
        const row=el('details',terrain,undefined,'resource-form-group');
        el('summary',row,'Terrain '+code);
        control(row,'Blocks movement',tile.solid,v=>commit(()=>tile.solid=v),{type:'checkbox'});
        number(row,'Minimap color index',tile.minimap,v=>commit(()=>tile.minimap=v));
        if(set.tiles[code])sprite(row,set.tiles[code]);
        else if(code!=='.')button(row,'Assign terrain sprite',()=>commit(()=>set.tiles[code]=structuredClone(set.floor)));
        if(set.tiles[code])button(row,'Clear terrain sprite',()=>commit(()=>delete set.tiles[code]));
        if(set.decorations?.[code])sprite(group(row,'Decoration'),set.decorations[code]);
    }
    const images=group(parent,'Sprite sheets');
    for(const [id,path] of Object.entries(tileset.images)){
        const row=group(images,id);
        control(row,'Asset path',path,v=>commit(()=>tileset.images[id]=v));
        const used=JSON.stringify({sets:tileset.sets,world:project.world,presentation:project.presentation}).includes(JSON.stringify(id));
        if(!used)button(row,'Delete unused sheet',()=>{if(confirm('Delete '+id+'?'))commit(()=>delete tileset.images[id]);});
    }
    const input=el('input',images);input.type='file';input.accept='image/png';input.setAttribute('aria-label','Add PNG sprite sheet');
    input.onchange=async()=>{const file=input.files[0];if(!file)return;const id=file.name.replace(/\.png$/i,'');if(Object.hasOwn(tileset.images,id))return;const reader=new FileReader();reader.onload=()=>commit(()=>tileset.images[id]=reader.result);reader.readAsDataURL(file);};
}
