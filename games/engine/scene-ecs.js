import {ensureEntityIds} from './entity-ids.js';
import {World} from './ecs.js';
export const Component = Object.freeze({
    position:'position', sprite:'sprite', event:'event', category:'category',
    dialogue:'dialogue', wander:'wander', player:'player'
});
export function addEvent(world,id,event,{mapId,index,kind,motion}={}) {
    world.create(id);
    world.set(id,Component.position,{x:motion?.x??event.x,y:motion?.y??event.y,mapId});
    world.set(id,Component.event,{event,index});
    if(event.sprite) world.set(id,Component.sprite,{id:event.sprite});
    if(kind) world.set(id,Component.category,{kind});
    if(event.nodes) world.set(id,Component.dialogue,event.nodes);
    if(event.wander) world.set(id,Component.wander,event.wander);
    return id;
}
export function runtimeScene(events,motion,player,sprite) {
    const world=new World();
    for(const event of events) addEvent(world,event,event,{motion:motion.get(event)});
    const id=world.create();
    world.set(id,Component.position,{x:player.x,y:player.y});
    world.set(id,Component.sprite,{id:sprite});
    world.set(id,Component.player,{});
    return world;
}
export function authoringScene(maps,classify) {
    ensureEntityIds(maps);
    const world=new World();
    for(const [mapId,map] of Object.entries(maps)) {
        map.events.forEach((event,index)=>addEvent(world,event.entityId||mapId+':'+index,event,{mapId,index,kind:classify(event)}));
    }
    return world;
}
