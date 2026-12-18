import {activeEvents} from './interaction-systems.js';
import {runSystems} from './ecs.js';
import {wanderSystem} from './wander.js';

function movement(world,context){
    context.move(context.dx,context.dy,context.dt);
}

function wandering(world,context){
    const scene=context.scene();
    if(scene)wanderSystem(world,{...scene,dt:context.dt});
}

const systems=Object.freeze([movement,wandering]);

export function updateExploration(game,dx,dy,dt){
    if(game.mode!=='world')return;
    runSystems(game.world,systems,{
        dx,dy,dt,
        move:(x,y,time)=>game.updateMovement(x,y,time),
        scene:()=>game.mode==='world'?{
            map:game.map(),solid:game.data.solid,
            active:new Set(activeEvents(game.world,game.playerEntity)),
            player:game.playerEntity
        }:null
    });
}
