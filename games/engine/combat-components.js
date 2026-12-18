export function damage(world, entity, amount) {
    const health = world.get(entity, 'health');
    health.hp = Math.max(0, health.hp - amount);
    return health.hp;
}

export function createOpponent(world, definition) {
    const entity = world.create('runtime:opponent');
    world.set(entity, 'health', {hp:definition.hp, maxHp:definition.hp});
    world.set(entity, 'attack', {power:definition.attack});
    world.set(entity, 'identity', {name:definition.name});
    return entity;
}

export function opponentView(world, entity, definition) {
    const view = {...definition};
    Object.defineProperty(view, 'hp', {
        enumerable:true,
        get:()=>world.get(entity, 'health').hp,
        set:value=>{world.get(entity, 'health').hp=value;}
    });
    return view;
}
