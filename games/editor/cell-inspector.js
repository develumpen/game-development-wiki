import {createElement as make,createButton as button} from './ui.js';
import {blockedTile} from '../engine/world.js';
import {layerValue,writeCell} from './map-model.js';
const TILE_NAMES={'.':'Floor','#':'Wall','~':'Water',H:'House',T:'Tree'};
const clone=structuredClone;
export function createCellInspector({editor,canvas,m,p,checkpoint,draw}) {
  function quick(x,y){
    const d=make('dialog',editor,undefined,'map-quick');
    const header=make('div',d,undefined,'map-canvas-header');
    make('h3',header,'Cell '+x+', '+y);
    button(header,'Close',()=>d.close());
    d.addEventListener('close',()=>{d.remove();draw();canvas.focus({preventScroll:true});},{once:true});
    const error=make('p',d,'','map-muted');error.setAttribute('role','status');
    make('p',d,'Base: '+(TILE_NAMES[m.tiles[y][x]]||m.tiles[y][x])+' · '+(blockedTile(m,p.tilesets,x,y)?'Blocked':'Walkable'));
    for(const id of ['background','objects','foreground','collision']){
      const value=layerValue(m,id,x,y);const line=make('div',d,undefined,'map-property');
      make('strong',line,id);make('span',line,value===null?'Inherited / empty':typeof value==='boolean'?(value?'Blocked':'Walkable'):value.image+' · '+value.rect.join(', '));
      if(value!==null)button(line,'Clear',()=>{checkpoint();writeCell(m,id,x,y,null);d.close();quick(x,y);});
    }
    for(const event of m.events.filter(ev=>ev.x===x&&ev.y===y)){
      const box=make('details',d);box.open=true;make('summary',box,event.pass?'Exit':event.sprite||'Event');
      const input=make('textarea',box);input.rows=8;input.value=JSON.stringify(event,null,2);input.setAttribute('aria-label','Event properties JSON');
      const actions=make('div',box,undefined,'editor-bar');
      button(actions,'Apply properties',()=>{
        try{const v=JSON.parse(input.value);if(!v||Array.isArray(v)||typeof v!=='object'||!Number.isInteger(v.x)||!Number.isInteger(v.y)||!m.tiles[v.y]?.[v.x])throw Error('Event needs valid x and y coordinates.');
          checkpoint();m.events[m.events.indexOf(event)]=v;d.close();
        }catch(e){error.textContent=e.message;}
      });
      button(actions,'Delete event',()=>{checkpoint();m.events.splice(m.events.indexOf(event),1);d.close();quick(x,y);});
      button(actions,'Duplicate event',()=>{checkpoint();m.events.push(clone(event));d.close();quick(x,y);});
    }
    const actions=make('div',d,undefined,'editor-bar');
    button(actions,'Add NPC / object',()=>{checkpoint();m.events.push({x,y,sprite:'npc',nodes:[{lines:['Hello.'],effects:[]}]});d.close();quick(x,y);});
    button(actions,'Add exit',()=>{
      const target=Object.entries(p.world.maps).find(([id,map])=>id!==Object.keys(p.world.maps).find(k=>p.world.maps[k]===m))||Object.entries(p.world.maps)[0];
      let dest;for(let yy=0;yy<target[1].tiles.length&&!dest;yy++)for(let xx=0;xx<target[1].tiles[yy].length;xx++)if(!blockedTile(target[1],p.tilesets,xx,yy)){dest={map:target[0],x:xx,y:yy};break;}
      if(!dest){error.textContent='No walkable destination in target map.';return;}
      checkpoint();m.events.push({x,y,pass:true,to:dest});d.close();quick(x,y);
    });
    button(actions,'Set player spawn',()=>{
      if(blockedTile(m,p.tilesets,x,y)){error.textContent='Spawn must be on a walkable tile.';return;}
      checkpoint();p.scenario.spawn={map:Object.keys(p.world.maps).find(k=>p.world.maps[k]===m),x,y};d.close();
    });
    d.showModal();
  }

return quick;
}
