import {Component} from './scene-ecs.js';
import {intersects,spriteBounds} from './rendering.js';
export function queueSceneSprites(world,{queue,view,tileSize,animations,draw,include=()=>true}) {
    let visible=0;
    for(const id of world.query(Component.position,Component.sprite)) {
        if(!include(id)) continue;
        const position=world.get(id,'motion')||world.get(id,Component.position);
        const sprite=world.get(id,Component.sprite).id;
        const x=Math.round((position.x+.5)*tileSize);
        const y=Math.round((position.y+1)*tileSize);
        if(!intersects(spriteBounds(animations?.[sprite],x,y),view)) continue;
        visible++;
        queue.push({depth:y,draw:()=>draw({sprite,x,y,player:world.get(id,Component.player)!==undefined})});
    }
    return visible;
}
