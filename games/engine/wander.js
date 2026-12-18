import {activeEvents} from './interaction-systems.js';
import {Component,interactionOf,interactionEntities} from './scene-ecs.js';
import {canOccupy,positionOf} from './collision-system.js';

const directions=[[1,0],[-1,0],[0,1],[0,-1]];

export function wanderSystem(world,{map,solid,active,player,dt,random=Math.random}) {
    const playerPosition=positionOf(world,player);
    for(const id of interactionEntities(world)){
        if(!world.has(id,Component.wander)||!active.has(id)||interactionOf(world,id).pass)continue;
        const origin=world.get(id,Component.position);
        const config=world.get(id,Component.wander);
        const motion=world.get(id,'motion')||{x:origin.x,y:origin.y,wait:1+random()*2};
        world.set(id,'motion',motion);
        if(motion.wait>0){
            motion.wait-=dt;
            continue;
        }
        const free=(x,y)=>canOccupy(world,{map,solid,active,entity:id,x,y});
        if(motion.tx===undefined){
            const [dx,dy]=directions[Math.floor(random()*directions.length)];
            const x=Math.round(motion.x)+dx;
            const y=Math.round(motion.y)+dy;
            if(!free(x,y)||Math.hypot(x-origin.x,y-origin.y)>(config.radius||2)||
                Math.hypot(playerPosition.x-x,playerPosition.y-y)<1.2){
                motion.wait=.5;
                continue;
            }
            motion.tx=x;
            motion.ty=y;
        }
        const dx=motion.tx-motion.x;
        const dy=motion.ty-motion.y;
        const distance=Math.hypot(dx,dy);
        const step=Math.min(distance,dt*(config.speed||1));
        if(Math.hypot(playerPosition.x-motion.tx,playerPosition.y-motion.ty)<.85){
            motion.wait=.5;
            continue;
        }
        if(distance>0){
            const x=motion.x+dx/distance*step;
            const y=motion.y+dy/distance*step;
            if(!free(x,y)){
                delete motion.tx;
                delete motion.ty;
                motion.wait=.5;
                continue;
            }
            motion.x=x;
            motion.y=y;
        }
        if(distance<=step){
            delete motion.tx;
            delete motion.ty;
            motion.wait=1+random()*3;
        }
    }
}

export function wanderEvents(game,dt){
    wanderSystem(game.world,{
        map:game.map(),solid:game.data.solid,
        active:new Set(activeEvents(game.world,game.playerEntity)),
        player:game.playerEntity,dt
    });
}
