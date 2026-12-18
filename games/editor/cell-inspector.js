import {protectedPositions} from './collision-model.js';
import {mapEntityCommands} from './map-entity-commands.js';
import {createElement as make,createButton as button} from './ui.js';
import {blockedTile} from '../engine/world.js';
import {layerValue,writeCell} from './map-model.js';
const TILE_NAMES={'.':'Floor','#':'Wall','~':'Water',H:'House',T:'Tree'};
export function createCellInspector({editor,canvas,m,p,world,checkpoint,draw}) {
  const entities=mapEntityCommands(p,m,world);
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
      if(value!==null)button(line,'Clear',()=>{if(id==='collision' && p.tilesets.tiles[m.tiles[y][x]]?.solid && protectedPositions(p,Object.keys(p.world.maps).find(key=>p.world.maps[key]===m),world).has(x+','+y)){error.textContent='Cannot block a protected cell.';return;}checkpoint();writeCell(m,id,x,y,null);d.close();quick(x,y);});
    }
    for(const id of entities.at(x,y)){
      const event=world.get(id,'event')?.event;
      const interaction=world.get(id,'interaction')||{};
      const sprite=world.get(id,'sprite')?.id;
      const box=make('details',d);box.open=true;make('summary',box,interaction.pass?'Exit':sprite||'Event');
      make('p',box,interaction.pass?'Destination: '+interaction.to?.map+' · '+interaction.to?.x+', '+interaction.to?.y:'Edit appearance and dialogue in Characters or Objects.');
      const actions=make('div',box,undefined,'editor-bar');
      button(actions,'Delete event',()=>{checkpoint();entities.remove(event);d.close();quick(x,y);});
      button(actions,'Duplicate event',()=>{checkpoint();entities.duplicate(id);d.close();quick(x,y);});
    }
    const actions=make('div',d,undefined,'editor-bar');
    for(const [kind,sprite,label] of [['character','npc','Add character'],['object','Chest','Add object']]){
      button(actions,label,()=>{checkpoint();entities.create({x,y,kind,sprite,nodes:[{lines:['Hello.'],effects:[]}]});d.close();quick(x,y);});
    }
    button(actions,'Add exit',()=>{
      const target=Object.entries(p.world.maps).find(([id,map])=>id!==Object.keys(p.world.maps).find(k=>p.world.maps[k]===m))||Object.entries(p.world.maps)[0];
      let dest;for(let yy=0;yy<target[1].tiles.length&&!dest;yy++)for(let xx=0;xx<target[1].tiles[yy].length;xx++)if(!blockedTile(target[1],p.tilesets,xx,yy)){dest={map:target[0],x:xx,y:yy};break;}
      if(!dest){error.textContent='No walkable destination in target map.';return;}
      checkpoint();entities.create({x,y,pass:true,to:dest});d.close();quick(x,y);
    });
    button(actions,'Set player spawn',()=>{
      if(blockedTile(m,p.tilesets,x,y)){error.textContent='Spawn must be on a walkable tile.';return;}
      checkpoint();entities.spawn(x,y);d.close();
    });
    d.showModal();
  }

return quick;
}
