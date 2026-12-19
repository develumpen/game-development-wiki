import {World} from './ecs.js';
const fields={position:['map','x','y'],health:['hp','maxHp'],inventory:['bag'],progress:['flags','quests','questLog','defeated']};
export function createRuntimeState(value){
    const world=new World();
    const player=world.create('player');
    world.set(player,'session',{mode:'world',cursor:0});
    world.set(player,'conversation',{lines:[],choices:[],choiceJournal:null});
    world.set(player,'battle',{turn:0,message:'',reward:null,battleJournal:null});
    const state={};
    for(const [type,keys] of Object.entries(fields)){
        world.set(player,type,Object.fromEntries(keys.map(key=>[key,value[key]])));
        for(const key of keys) Object.defineProperty(state,key,{
            enumerable:true,
            get:()=>world.get(player,type)[key],
            set:next=>world.get(player,type)[key]=next
        });
    }
    return {world,player,state};
}

export function createMotionStore(world){
    return {
        get(event){return world.get(event.entityId,'motion');},
        set(event,value){world.set(event.entityId,'motion',value);return this;}
    };
}

export function initialPlayerState(data,records) {
    const components = records?.find(record=>record.id==='player')?.components;
    const spawn = components?.position ?? data.spawn;
    const maxHp = components?.health?.maxHp ?? data.hp;
    return {
        ...structuredClone(spawn),
        hp:maxHp,
        maxHp,
        bag:structuredClone(components?.inventory?.bag ?? data.bag),
        flags:{},quests:{},questLog:{},defeated:{}
    };
}

export function initializePlayerComponents(world,player,data,records) {
    const components = records?.find(record=>record.id==='player')?.components ?? {};
    const reserved = new Set([...Object.keys(fields),'session','conversation','battle','attack','locomotion']);
    for (const [type,value] of Object.entries(components)) {
        if (!reserved.has(type)) {
            world.set(player,type,structuredClone(value));
        }
    }
    for (const type of Object.keys(fields)) {
        if (components[type]) {
            world.set(player,type,{...structuredClone(components[type]),...world.get(player,type)});
        }
    }
    world.set(player,'player',{...structuredClone(components.player)});
    world.set(player,'attack',{...structuredClone(components.attack),power:components.attack?.power ?? data.attack});
    world.set(player,'locomotion',{
        ...structuredClone(components.locomotion),
        speed:components.locomotion?.speed ?? data.moveSpeed ?? 4,
        facing:[0,-1],gateLock:false
    });
}
