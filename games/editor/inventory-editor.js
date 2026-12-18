import {createElement as el,createButton as button} from './ui.js';
import {group,number} from './resource-controls.js';
export function inventoryEditor({parent,scenario,commit,preview,bag=scenario.bag,setItem=(id,count)=>commit(()=>{if(count===0)delete scenario.bag[id];else scenario.bag[id]=count;})}){
    const panel=group(parent,'Starting inventory','Items the hero carries when a new game begins.');
    const entries=Object.entries(bag).filter(([id,n])=>n>0&&scenario.items[id]);
    if(!entries.length)el('p',panel,'The hero starts with an empty bag.');
    for(const [id,n] of entries){
        const row=el('div',panel,undefined,'inventory-row');
        preview?.(row,scenario.items[id].sprite);
        number(row,scenario.items[id].name,n,v=>setItem(id,v),1);
        button(row,'Remove',()=>setItem(id,0));
    }
    const available=Object.entries(scenario.items).filter(([id])=>!(bag[id]>0));
    if(!available.length)return;
    const row=el('div',panel,undefined,'editor-bar');
    const select=el('select',row);select.setAttribute('aria-label','Item to add');
    for(const [id,item] of available)el('option',select,item.name).value=id;
    button(row,'Add item',()=>setItem(select.value,1));
}
