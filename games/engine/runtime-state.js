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
