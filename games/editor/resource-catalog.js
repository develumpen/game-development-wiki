import {eventKind} from './event-kind.js';
// Project-specific adapters; the browser does not know the RPG schema.
export function resourceCatalog(project, section) {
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
        return Object.entries(project.world.maps).flatMap(([mapId,map]) =>
            map.events.flatMap((event,index) => {
                if (eventKind(event) !== (section === 'Characters' ? 'character' : 'object')) return [];
                const title = event.nodes?.[0]?.lines?.[0];
                return [{
                    id: mapId + ':' + index,
                    title: event.sprite === 'npc' && title ? title : (event.sprite || 'Object'),
                    value: event,
                    preview: animation(event.sprite),
                    description: (map.name || mapId) + ' · ' + event.x + ', ' + event.y,
                    assign: next => map.events[index] = next
                }];
            }));
    }
    if (section === 'Player & settings') {
        return [
            {id:'player',title:'Player',value:scenario,preview:animation('hero'),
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
