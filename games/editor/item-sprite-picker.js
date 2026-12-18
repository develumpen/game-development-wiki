import {createButton as button} from './ui.js';
import {group} from './resource-controls.js';
import {openSpritePicker} from './sprite-picker.js';

export function itemSpritePicker({parent,item,project,commit,preview,base}) {
    const panel=group(parent,'Item artwork','Assign a sprite from your uploaded assets.');
    const tileset=project.tilesets;
    preview(panel,item.sprite);
    const choose=button(panel,item.sprite?'Change sprite':'Choose sprite',()=>{
        openSpritePicker({
            parent:panel,images:tileset.images,cellSizes:tileset.sheetCells,
            defaultSize:tileset.tileSize,base,initial:item.sprite,preview,
            onSelect:spec=>commit(()=>item.sprite=spec)
        });
    });
    choose.disabled=!Object.keys(tileset.images).length;
    if(item.sprite)button(panel,'Clear artwork',()=>commit(()=>delete item.sprite));
}
