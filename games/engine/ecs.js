// Small component-indexed ECS. Components are data; systems are functions.
export class World {
    #entities = new Set();
    #components = new Map();
    #next = 0;
    create(id = Symbol(++this.#next)) {
        if (this.#entities.has(id)) throw Error('Duplicate entity');
        this.#entities.add(id);
        return id;
    }
    set(id, type, data) {
        if (!this.#entities.has(id)) throw Error('Unknown entity');
        if (!this.#components.has(type)) this.#components.set(type, new Map());
        this.#components.get(type).set(id, data);
        return this;
    }
    get(id, type) {
        return this.#components.get(type)?.get(id);
    }
    has(id, type) {
        return this.#components.get(type)?.has(id) || false;
    }
    componentTypes(id) {
        return [...this.#components.keys()].filter(type => this.has(id, type));
    }
    remove(id, type) {
        return this.#components.get(type)?.delete(id) || false;
    }
    destroy(id) {
        for (const store of this.#components.values()) store.delete(id);
        return this.#entities.delete(id);
    }
    *query(...types) {
        const stores = types.map(type => this.#components.get(type));
        if (stores.some(store => !store)) return;
        const smallest = stores.reduce((a,b) => a.size <= b.size ? a : b, this.#entities);
        for (const id of [...smallest.keys()]) {
            if (this.#entities.has(id) && stores.every(store => store.has(id))) yield id;
        }
    }
}
export function runSystems(world, systems, context) {
    for (const system of systems) system(world, context);
}
