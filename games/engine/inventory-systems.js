// Inventory and health operations use components directly.
export function itemCount(world, entity, id) {
    return world.get(entity, 'inventory').bag[id] || 0;
}

export function changeInventory(world, entity, id, amount) {
    const bag = world.get(entity, 'inventory').bag;
    const before = itemCount(world, entity, id);
    const count = Math.max(0, before + amount);
    if (count === 0) {
        delete bag[id];
    } else {
        bag[id] = count;
    }
    return {before, count};
}

export function restoreHealth(world, entity, amount) {
    const health = world.get(entity, 'health');
    health.hp = Math.min(health.maxHp, health.hp + amount);
}

export function countSystem(id) {
    return itemCount(this.world, this.playerEntity, id);
}

export function giveSystem(id, n = 1) {
    const {before, count} = changeInventory(this.world, this.playerEntity, id, n);
    if (before !== count) {
        this.bus.emit({type:'inventory', id, count});
    }
}

export function useSystem(id) {
    const item = this.data.items[id];
    const health = this.world.get(this.playerEntity, 'health');
    if (!item?.heal || !this.count(id) || health.hp === health.maxHp) {
        return false;
    }
    this.give(id, -1);
    restoreHealth(this.world, this.playerEntity, item.heal);
    return true;
}
