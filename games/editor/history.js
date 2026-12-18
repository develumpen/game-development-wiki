// Snapshot history is independent of the DOM and project schema.
export class History {
    #past = [];
    #future = [];
    #limit;
    constructor(limit = 50) {
        this.#limit = limit;
    }
    checkpoint(value) {
        this.#past.push(structuredClone(value));
        if (this.#past.length > this.#limit) this.#past.shift();
        this.#future = [];
    }
    undo(current) {
        if (!this.#past.length) return null;
        this.#future.push(structuredClone(current));
        return this.#past.pop();
    }
    redo(current) {
        if (!this.#future.length) return null;
        this.#past.push(structuredClone(current));
        return this.#future.pop();
    }
    clear() {
        this.#past = [];
        this.#future = [];
    }
}
