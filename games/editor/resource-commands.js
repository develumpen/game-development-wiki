// Domain operations, independent of the DOM.
export function references(project, kind, id, world) {
    const found = [];
    if (kind === 'Items' && Object.hasOwn(world?.get('player','inventory')?.bag ?? project.scenario.bag,id)) found.push('Starting inventory');
    function visit(value,path) {
        if (!value || typeof value !== 'object') return;
        for (const [key,child] of Object.entries(value)) {
            if (key === ({Items:'item',Enemies:'enemy',Quests:'quest'})[kind] && child === id) found.push(path);
            else if (typeof child === 'object') visit(child,path+'.'+key);
        }
    }
    if (world) {
        for (const entity of world.query('position')) {
            const path = world.get(entity,'position').mapId+'.'+entity;
            visit(world.get(entity,'dialogue'),path+'.dialogue');
            visit(world.get(entity,'interaction'),path+'.interaction');
        }
    } else {
        for (const [mapId,map] of Object.entries(project.world.maps)) visit(map.events,mapId);
    }
    return [...new Set(found)];
}
export function uniqueId(collection, title) {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'resource';
    let id = base, n = 2;
    while (Object.hasOwn(collection,id)) id = base+'-'+n++;
    return id;
}
export function collectionCommands(project,kind,commit,selection,world) {
    const collection = project.scenario[({Items:'items',Enemies:'enemies',Quests:'quests'})[kind]];
    const defaults = {Items:{name:'New item'},Enemies:{name:'New enemy',hp:10,attack:1},Quests:'New quest'};
    return {
        create() {
            const value = structuredClone(defaults[kind]);
            const id = uniqueId(collection,typeof value==='string'?value:value.name);
            selection.id=id; selection.query='';
            commit(()=>collection[id]=value);
        },
        duplicate(record) {
            const value=structuredClone(record.value);
            const id=uniqueId(collection,record.id+'-copy');
            if(typeof value==='object') value.name += ' (copy)';
            selection.id=id; selection.query='';
            commit(()=>collection[id]=typeof value==='string'?value+' (copy)':value);
        },
        remove(record) {
            const used=references(project,kind,record.id,world);
            if(used.length) throw Error('Cannot delete: used by '+used.join(', '));
            commit(()=>{
                delete collection[record.id];
                if(kind==='Quests') delete project.scenario.questHints?.[record.id];
            });
        }
    };
}
