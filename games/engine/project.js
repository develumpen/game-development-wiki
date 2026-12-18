import {decodeProject,encodeProject} from './project-ecs.js';
import {compileWorld,blockedTile} from './world.js';
import {deserializeWorld} from './ecs-serialization.js';

function validateDialogue(nodes,scenario) {
    for (const node of nodes ?? []) {
        if (node.enemy && !Object.hasOwn(scenario.enemies,node.enemy)) {
            throw Error('Unknown enemy '+node.enemy);
        }
        for (const effect of [...(node.effects ?? []),...(node.choices ?? []).flatMap(choice=>choice.effects ?? [])]) {
            if (effect.item && !Object.hasOwn(scenario.items,effect.item)) {
                throw Error('Unknown item '+effect.item);
            }
            if (effect.quest && !Object.hasOwn(scenario.quests,effect.quest)) {
                throw Error('Unknown quest '+effect.quest);
            }
        }
    }
}

export function validateNativeEntities(project) {
    const world = deserializeWorld(project.entities);
    const maps = project.world.maps;
    for (const type of ['player','position','health','attack','locomotion','inventory']) {
        if (!world.has('player',type)) {
            throw Error('Missing player component: '+type);
        }
    }
    for (const id of world.query()) {
        const position = world.get(id,'position');
        const mapId = id === 'player' ? position?.map : position?.mapId;
        if (!position || !Number.isInteger(position.x) || !Number.isInteger(position.y) ||
            !maps[mapId]?.tiles[position.y]?.[position.x]) {
            throw Error('Invalid entity position: '+id);
        }
        if (id === 'player') continue;
        const destination = world.get(id,'interaction')?.to ?? world.get(id,'event')?.to;
        if (destination && (!Number.isInteger(destination.x) || !Number.isInteger(destination.y) ||
            !maps[destination.map] || blockedTile(maps[destination.map],project.tilesets,destination.x,destination.y))) {
            throw Error('Invalid entity destination: '+id);
        }
        const nodes = world.get(id,'dialogue');
        if (nodes !== undefined && !Array.isArray(nodes)) {
            throw Error('Invalid dialogue component: '+id);
        }
        validateDialogue(nodes,project.scenario);
    }
    return world;
}

export function compileProject(p){
 if(p?.version===2)validateNativeEntities(p);
 return compileLegacyProject(decodeProject(p));
}

function compileLegacyProject(p){
 if(p?.version!==1||! /^[a-z0-9_-]{1,64}$/.test(p.id)||!p.scenario||!p.presentation)throw Error('Invalid project');
 return validateDefinition({...p.scenario,...compileWorld(p.world,p.tilesets)},p.presentation,true);
}

function validateDefinition(d,u,legacy){
 const s=d.spawn;
 if(!d.title||![d.hp,d.attack,d.moveSpeed].every(n=>Number.isFinite(n)&&n>0)||!s||!d.maps[s.map]?.tiles[s.y]?.[s.x]||blockedTile(d.maps[s.map],d.tileset,s.x,s.y))throw Error('Invalid player settings or spawn');
 if(!d.items||!d.enemies||!d.quests||!d.bag||!Array.isArray(u.palette)||u.palette.length!==16||u.palette.some(c=>!/^#[0-9a-f]{6}$/i.test(c))||!Array.isArray(u.intro)||!u.sprites||typeof u.spriteImage!=='string')throw Error('Missing or invalid project settings');
 for(const [id,n] of Object.entries(d.bag))if(!Object.hasOwn(d.items,id)||!Number.isSafeInteger(n)||n<0)throw Error('Invalid starting item '+id);
 for(const [id,e] of Object.entries(d.enemies))if(!e.name||!Number.isFinite(e.hp)||e.hp<=0||!Number.isFinite(e.attack)||e.attack<0)throw Error('Invalid enemy '+id);
 if(legacy)for(const m of Object.values(d.maps))for(const e of m.events)validateDialogue(e.nodes,d);
 return d;
}
export async function readProject(file){if(!file||file.size>20*1024*1024)throw Error('Select a project under 20 MB');const p=decodeProject(JSON.parse(await file.text()));compileProject(p);return p;}

export function compileNativeProject(project) {
    if (project?.version !== 2 || !/^[a-z0-9_-]{1,64}$/.test(project.id) || !project.scenario || !project.presentation) {
        throw Error('Invalid native project');
    }
    const entities = validateNativeEntities(project);
    const terrain = compileWorld(project.world,project.tilesets,{validateEvents:false});
    const definition = {
        ...project.scenario,
        ...terrain,
        spawn:entities.get('player','position'),
        hp:entities.get('player','health').maxHp,
        attack:entities.get('player','attack').power,
        moveSpeed:entities.get('player','locomotion').speed,
        bag:entities.get('player','inventory').bag
    };
    return validateDefinition(definition,project.presentation,false);
}

export async function readNativeProject(file) {
    if (!file || file.size > 20*1024*1024) {
        throw Error('Select a project under 20 MB');
    }
    const source = JSON.parse(await file.text());
    const native = source.version === 2 ? source : encodeProject(source);
    compileNativeProject(native);
    return native;
}
