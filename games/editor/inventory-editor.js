import {createElement as el,createButton as button} from './ui.js';
import {group,number} from './resource-controls.js';
export function inventoryEditor({parent,scenario,commit,preview}){
    const panel=group(parent,'Starting inventory','Items the hero carries when a new game begins.');
    const entries=Object.entries(scenario.bag).filter(([id,n])=>n>0&&scenario.items[id]);
    if(!entries.length)el('p',panel,'The hero starts with an empty bag.');
    for(const [id,n] of entries){
        const row=el('div',panel,undefined,'inventory-row');
        preview?.(row,scenario.items[id].sprite);
        number(row,scenario.items[id].name,n,v=>commit(()=>scenario.bag[id]=v),1);
        button(row,'Remove',()=>commit(()=>delete scenario.bag[id]));
    }
    const available=Object.entries(scenario.items).filter(([id])=>!(scenario.bag[id]>0));
    if(!available.length)return;
    const row=el('div',panel,undefined,'editor-bar');
    const select=el('select',row);select.setAttribute('aria-label','Item to add');
    for(const [id,item] of available)el('option',select,item.name).value=id;
    button(row,'Add item',()=>commit(()=>scenario.bag[select.value]=1));
}
