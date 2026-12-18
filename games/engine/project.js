import {decodeProject} from './project-ecs.js';
import {compileWorld,blockedTile} from './world.js';
export function compileProject(p){
 p=decodeProject(p);
 if(p?.version!==1||! /^[a-z0-9_-]{1,64}$/.test(p.id)||!p.scenario||!p.presentation)throw Error('Invalid project');
 const d={...p.scenario,...compileWorld(p.world,p.tilesets)},s=d.spawn,u=p.presentation;
 if(!d.title||![d.hp,d.attack,d.moveSpeed].every(n=>Number.isFinite(n)&&n>0)||!s||!d.maps[s.map]?.tiles[s.y]?.[s.x]||blockedTile(d.maps[s.map],d.tileset,s.x,s.y))throw Error('Invalid player settings or spawn');
 if(!d.items||!d.enemies||!d.quests||!d.bag||!Array.isArray(u.palette)||u.palette.length!==16||u.palette.some(c=>!/^#[0-9a-f]{6}$/i.test(c))||!Array.isArray(u.intro)||!u.sprites||typeof u.spriteImage!=='string')throw Error('Missing or invalid project settings');
 for(const [id,n] of Object.entries(d.bag))if(!Object.hasOwn(d.items,id)||!Number.isSafeInteger(n)||n<0)throw Error('Invalid starting item '+id);
 for(const [id,e] of Object.entries(d.enemies))if(!e.name||!Number.isFinite(e.hp)||e.hp<=0||!Number.isFinite(e.attack)||e.attack<0)throw Error('Invalid enemy '+id);
 for(const m of Object.values(d.maps))for(const e of m.events)for(const n of e.nodes||[]){if(n.enemy&&!Object.hasOwn(d.enemies,n.enemy))throw Error('Unknown enemy '+n.enemy);for(const f of [...(n.effects||[]),...(n.choices||[]).flatMap(c=>c.effects||[])]){if(f.item&&!Object.hasOwn(d.items,f.item))throw Error('Unknown item '+f.item);if(f.quest&&!Object.hasOwn(d.quests,f.quest))throw Error('Unknown quest '+f.quest);}}
 return d;
}
export async function readProject(file){if(!file||file.size>20*1024*1024)throw Error('Select a project under 20 MB');const p=decodeProject(JSON.parse(await file.text()));compileProject(p);return p;}
