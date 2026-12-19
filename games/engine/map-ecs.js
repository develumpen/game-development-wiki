import {deserializeWorld} from './ecs-serialization.js';
import {decodeProject,encodeProject} from './project-ecs.js';

export function encodeMapVersion(native,mapId) {
    if (!Object.hasOwn(native.world.maps,mapId)) {
        throw Error('Unknown map: '+mapId);
    }
    return structuredClone({
        version:2,
        map:native.world.maps[mapId],
        entities:native.entities.filter(record=>record.components.position?.mapId===mapId)
    });
}

export function applyMapVersion(native,mapId,version) {
    const result = structuredClone(native);
    if (!Object.hasOwn(result.world.maps,mapId)) {
        throw Error('Unknown map: '+mapId);
    }
    if (version.version !== 2) {
        const legacy = decodeProject(result);
        legacy.world.maps[mapId] = structuredClone(version);
        version = encodeMapVersion(encodeProject(legacy),mapId);
    }
    if (!version.map || !Array.isArray(version.entities) ||
        version.entities.some(record=>record.id==='player'||record.components.position?.mapId!==mapId)) {
        throw Error('Invalid map entity records');
    }
    result.world.maps[mapId] = structuredClone(version.map);
    result.entities = result.entities.filter(record=>record.components.position?.mapId!==mapId);
    result.entities.push(...structuredClone(version.entities));
    // Validate entity identity without constructing legacy map event arrays.
    const world = deserializeWorld(result.entities);
    for (const type of ['player','position','health','attack','locomotion','inventory']) {
        if (!world.has('player',type)) {
            throw Error('Missing player component: '+type);
        }
    }
    for (const id of world.query()) {
        if (id === 'player') continue;
        const position = world.get(id,'position');
        if (!position || !Object.hasOwn(result.world.maps,position.mapId)) {
            throw Error('Unknown entity map: '+position?.mapId);
        }
    }
    return result;
}
