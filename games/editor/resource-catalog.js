import {playerCommands} from './player-commands.js';
import {createAuthoringWorld} from './authoring-world.js';
import {componentCommands} from './component-commands.js';
import {authoringScene,Component,eventView} from '../engine/scene-ecs.js';
import {eventKind} from './event-kind.js';
// Project-specific adapters; the browser does not know the RPG schema.
export function resourceCatalog(project, section, scene) {
    const scenario = project.scenario;
    const animation = key => {
        const clip = project.presentation.animations?.[key];
        return clip?.frames?.length ? {image: clip.image, rect: clip.frames[0], flipX: clip.flipX} : null;
    };
    const record = (id, value, collection, preview, description) => ({
        id, title: value?.name || (typeof value === 'string' ? value : id),
        value, preview, description, assign: next => collection[id] = next
    });
    if (section === 'Characters' || section === 'Objects') {
        const world=scene ?? authoringScene(project.world.maps,eventKind);
        const records=[];
        for(const id of world.query(Component.position,Component.category)) {
            const category=world.get(id,Component.category);
            if(category.kind !== (section==='Characters'?'character':'object')) continue;
            const source=world.get(id,Component.event);
            const event=scene ? eventView(world,id) : source.event;
            const index=source?.index;
            const {mapId,x,y}=world.get(id,Component.position);
            const map=project.world.maps[mapId];
            const sprite=world.get(id,Component.sprite)?.id;
            const title=world.get(id,Component.dialogue)?.[0]?.lines?.[0];
            records.push({
                id,title:sprite==='npc'&&title?title:(sprite||'Object'),
                value:event,category:category.kind,components:componentCommands(world,id,{projectLegacy:!scene}),preview:animation(sprite),
                description:(map.name||mapId)+' · '+x+', '+y,
                assign:scene ? undefined : next=>map.events[index]=next
            });
        }
        return records;
    }
    if (section === 'Player') {
        const world = scene ?? createAuthoringWorld().sync(project);
        return [
            {id:'player',title:'Player',value:scenario,components:playerCommands(world,scenario,{projectLegacy:!scene}),preview:animation('hero'),
                description:'Health, movement, inventory and spawn',assign:next=>project.scenario=next,
                keys:['hp','attack','moveSpeed','spawn','bag','title']}
        ];
    }
    const collections = {
        Items: scenario.items, Enemies: scenario.enemies, Quests: scenario.quests,
        Tilesets: project.tilesets.sets, Presentation: project.presentation
    };
    const collection = collections[section];
    if (!collection) return [];
    return Object.entries(collection).map(([id,value]) => {
        const preview = section === 'Enemies' ? animation(id) :
            section === 'Tilesets' ? value.floor : section === 'Items' ? value.sprite : null;
        const description = section === 'Enemies' ? 'HP ' + value.hp + ' · Attack ' + value.attack :
            section === 'Items' ? (value.heal ? 'Restores ' + value.heal + ' HP' : 'Inventory item') :
            section === 'Quests' ? (scenario.questHints?.[id] || 'Quest') : id;
        return record(id,value,collection,preview,typeof description === 'string' ? description : id);
    });
}
