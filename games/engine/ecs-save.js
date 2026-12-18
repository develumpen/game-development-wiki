import {serializeWorld, deserializeWorld} from './ecs-serialization.js';
import {World} from './ecs.js';

const fields = {
    position: ['map','x','y'],
    health: ['hp','maxHp'],
    inventory: ['bag'],
    progress: ['flags','quests','questLog','defeated'],
};

export function encodeSave(snapshot) {
    const world = new World();
    const player = world.create('player');
    for (const [type,keys] of Object.entries(fields)) {
        world.set(player,type,Object.fromEntries(keys.map(key => [key,snapshot.state[key]])));
    }
    world.set(player,'locomotion',{facing:snapshot.facing,gateLock:snapshot.gateLock});
    return {version:3,entities:serializeWorld(world)};
}

export function decodeSave(snapshot) {
    if (snapshot?.version !== 3) {
        return snapshot;
    }
    const world = deserializeWorld(snapshot.entities);
    const ids = [...world.query()];
    if (ids.length !== 1 || ids[0] !== 'player') {
        throw Error('Invalid saved player entity');
    }
    const state = {};
    for (const [type,keys] of Object.entries(fields)) {
        const component = world.get('player',type);
        if (!component || typeof component !== 'object' || Array.isArray(component)) {
            throw Error('Missing save component: ' + type);
        }
        for (const key of keys) {
            state[key] = component[key];
        }
    }
    const locomotion = world.get('player','locomotion');
    return {version:2,state,facing:locomotion?.facing,gateLock:locomotion?.gateLock};
}
