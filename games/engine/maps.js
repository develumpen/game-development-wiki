/* Read-only cartography derived from scenario and runtime state. */
export function worldMap(game) {
    const nodes = Object.entries(game.data.worldLayout).map(([id, position]) => ({
        id, ...position, name: game.data.maps[id].name, current: id === game.state.map
    }));
    const routes = new Map();
    for (const entity of game.world.query('position', 'interaction')) {
        const { pass, to, when } = game.world.get(entity, 'interaction');
        if (!pass || !to) {
            continue;
        }
        // Both directions share a line. Keep locked gates visible on the map.
        const from = game.world.get(entity, 'position').mapId;
        const key = JSON.stringify([from, to.map].sort());
        const route = routes.get(key) ?? { from, to: to.map, open: true };
        route.open = route.open && game.eligible(when);
        routes.set(key, route);
    }
    return { nodes, routes: [...routes.values()] };
}

export function localMap(game){
 const m=game.map();
 return {tiles:m.tiles,collision:m.layers?.collision,solid:game.data.solid,markers:game.events().map(e=>({x:e.x,y:e.y,kind:e.pass?'exit':e.nodes?.some(n=>n.enemy)?'enemy':'object'})),player:{x:game.state.x,y:game.state.y}};
}

export function drawMinimap(g,art,W,top=16){
 const m=localMap(g),scale=Math.min(2,48/m.tiles[0].length,30/m.tiles.length),w=Math.ceil(m.tiles[0].length*scale),h=Math.ceil(m.tiles.length*scale),x=W-w-5,y=top;
 art.rect(x-2,y-2,w+4,h+4,0);art.rect(x-1,y-1,w+2,h+2,12);
 m.tiles.forEach((row,j)=>[...row].forEach((t,i)=>art.rect(x+Math.floor(i*scale),y+Math.floor(j*scale),Math.max(1,Math.ceil(scale)),Math.max(1,Math.ceil(scale)),m.collision?.[j]?.[i]===true?1:m.collision?.[j]?.[i]===false?2:g.data.tileset.tiles[t].minimap)));
 for(const o of m.markers)art.rect(x+Math.floor(o.x*scale),y+Math.floor(o.y*scale),2,2,o.kind==='exit'?11:o.kind==='enemy'?6:13);
 const px=x+Math.round(m.player.x*scale),py=y+Math.round(m.player.y*scale);
 art.rect(px-1,py-1,4,4,0);art.rect(px,py,2,2,3);
}
export function drawWorldMap(g,art,box,text,W=240){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 box(2,12,236,146);text('WORLD MAP',8,18);text('N',222,18);
 const {nodes:layout,routes}=worldMap(g);
 if(!layout.length)return;
 const minX=Math.min(...layout.map(n=>n.x)),maxX=Math.max(...layout.map(n=>n.x));
 const minY=Math.min(...layout.map(n=>n.y)),maxY=Math.max(...layout.map(n=>n.y));
 const nodes=layout.map(n=>({...n,
     x:Math.round(minX===maxX?W/2:42+(n.x-minX)* (W-84)/(maxX-minX)),
     y:Math.round(minY===maxY?78:42+(n.y-minY)*68/(maxY-minY)),
     label:String(n.label||n.name||n.id).slice(0,14)
 }));
 const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
 for(const route of routes){
 const a=byId[route.from],b=byId[route.to];
 if(!a||!b)continue;
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
 // Orthogonal schematic routes, dotted when locked.
 for(let i=0;i<=dx;i+=3)if(route.open||i%6===0)art.rect(x+i,a.y,3,2,route.open?10:6);
 for(let i=0;i<=dy;i+=3)if(route.open||i%6===0)art.rect(b.x,y+i,2,3,route.open?10:6);
 }
 for(const n of nodes){
 art.rect(n.x-5,n.y-5,11,11,n.current?6:0);art.rect(n.x-3,n.y-3,7,7,n.current?13:11);
 const labelX=clamp(n.x-Math.floor(n.label.length*6/2),6,234-n.label.length*6);
 text(n.label,labelX,n.y+8);
 }
 art.rect(8,136,5,5,13);text('YOU',16,135);art.rect(49,137,8,2,10);text('OPEN',60,135);art.rect(100,137,3,2,6);art.rect(106,137,3,2,6);text('LOCKED',113,135);text('B BACK',190,146);
}
