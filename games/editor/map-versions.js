import {applyMapVersion,encodeMapVersion} from '../engine/map-ecs.js';
import {decodeProject} from '../engine/project-ecs.js';
import {mapFormat} from '../../examples/study-maps.js';
import {studyDescriptor} from '../../examples/tilemap-study.js';
import {compileNativeProject} from '../engine/project.js';
export function mapVersions(parent,m,{p,mapId,original,study,versions,baselines,signature,dirty,el,button,checkpoint,change,render,status,replaceMap,snapshot}){
 const store=globalThis.ConsoleWrapper?.mapVersions;
 if(!store){el('p','Map version storage unavailable.',parent);return;}
 const row=el('div',undefined,parent);row.className='editor-bar';
 const label=el('label','Saved map version',row),sel=el('select',undefined,label);
 el('option','Original / new draft',sel).value='';
 for(const record of store.list(p.id,mapId))if(record.format===mapFormat)el('option',record.version,sel).value=record.version;
 sel.value=versions.get(mapId)||'';
 const name=el('input',undefined,row);name.placeholder='New version name';name.maxLength=64;name.setAttribute('aria-label','New version name');
 const validate=candidate=>{const native=applyMapVersion(snapshot(),mapId,candidate);compileNativeProject(native);const checked=decodeProject(native);if(study&&studyDescriptor(original).validate(checked.world.maps[mapId])===false)throw Error('Incompatible study map');};
 const load=()=>{const previous=versions.get(mapId)||'';try{if(dirty(mapId)&&!confirm('Discard unsaved map changes?')){sel.value=previous;return;}const record=sel.value?store.get(p.id,mapId,sel.value):null;if(sel.value&&record?.format!==mapFormat)throw Error('Version unavailable');const candidate=structuredClone(record?.data??original.world.maps[mapId]);if(!candidate)throw Error('No original map');validate(candidate);checkpoint();replaceMap(candidate);versions.set(mapId,sel.value);baselines.set(mapId,signature(encodeMapVersion(snapshot(),mapId)));render();status.textContent='Map loaded';}catch(e){sel.value=previous;status.textContent=e.message;}};
 sel.onchange=load;
 function save(value,replace){const native=snapshot();const candidate=study?decodeProject(native).world.maps[mapId]:encodeMapVersion(native,mapId);validate(candidate);const record=store.save(p.id,mapId,value,mapFormat,candidate,{replace});versions.set(mapId,record.version);baselines.set(mapId,signature(encodeMapVersion(snapshot(),mapId)));render();status.textContent='Saved '+record.version+'. Select it in the matching game console settings.';}
 button(row,'Save as new',()=>save(name.value,false));
 button(row,'Update selected',()=>{if(sel.value&&confirm('Overwrite '+sel.value+'?'))save(sel.value,true);}).disabled=!sel.value;
 button(row,'Delete selected',()=>{if(sel.value&&confirm('Delete '+sel.value+'?')){store.remove(p.id,mapId,sel.value);versions.delete(mapId);baselines.delete(mapId);render();status.textContent='Deleted version; draft retained.';}}).disabled=!sel.value;
 button(row,'Reset collision',()=>{if(!confirm('Restore original collision overrides?'))return;const grid=original.world.maps[mapId]?.layers?.collision;if(grid&&(grid.length!==m.tiles.length||grid.some(r=>r.length!==m.tiles[0].length)))throw Error('Original collision dimensions differ');change(()=>{if(grid)(m.layers??={}).collision=structuredClone(grid);else if(m.layers)delete m.layers.collision;});});
 const active=store.settings(p.id),selected=active.selections.find(s=>s.mapId===mapId)?.version;
 el('p',(dirty(mapId)?'Unsaved map changes. ':'')+(active.enabled&&selected?'Game debug version: '+selected:'Game uses original map.'),parent);
}
