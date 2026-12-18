// Preserve authored IDs; assign deterministic IDs to legacy events on import.
export function ensureEntityIds(maps) {
    const used = new Set(['player','runtime:opponent']);
    for (const map of Object.values(maps)) {
        for (const event of map.events) {
            if (typeof event.entityId === 'string' && event.entityId && !used.has(event.entityId)) {
                used.add(event.entityId);
            } else {
                delete event.entityId;
            }
        }
    }
    for (const [mapId,map] of Object.entries(maps)) {
        map.events.forEach((event,index)=>{
            if (event.entityId) return;
            const base = mapId + ':' + index;
            let id = base;
            let suffix = 1;
            while (used.has(id)) id = base + ':' + suffix++;
            event.entityId = id;
            used.add(id);
        });
    }
}
export function newEntityId() {
    return 'entity:' + crypto.randomUUID();
}
