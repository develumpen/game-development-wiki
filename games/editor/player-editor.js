import {inventoryEditor} from './inventory-editor.js';
import {group,number} from './resource-controls.js';

export function playerEditor({parent,record,commit,preview}) {
    const components = record.components;
    const stats = group(parent,'Player stats');
    number(stats,'Maximum health',components.get('health').maxHp,
        next=>commit(()=>components.setHealth(next)),1);
    number(stats,'Attack damage',components.get('attack').power,
        next=>commit(()=>components.setAttack(next)),1);
    number(stats,'Movement speed',components.get('locomotion').speed,
        next=>commit(()=>components.setSpeed(next)),0.1,0.1);
    inventoryEditor({
        parent,scenario:record.value,preview,
        bag:components.get('inventory').bag,
        setItem:(id,count)=>commit(()=>components.setItem(id,count))
    });
}
