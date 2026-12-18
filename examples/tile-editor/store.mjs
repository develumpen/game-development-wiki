// State contains only immutable values; image resources belong to the view.
export class Store {
    #state;
    #listeners = new Set();
    #reducer;

    constructor(initialState, reducer) {
        this.#state = initialState;
        this.#reducer = reducer;
    }

    getState() {
        return this.#state;
    }

    dispatch(action) {
        const next = this.#reducer(this.#state, action);
        if (next === this.#state) {
            return;
        }
        this.#state = next;
        for (const listener of [...this.#listeners]) {
            if (this.#listeners.has(listener)) {
                listener(next);
            }
        }
    }

    subscribe(listener) {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }
}

export function initialState(tileset) {
    return Object.freeze({
        tileSize: 32,
        selectedTileset: tileset,
        selectedTile: null,
        atlasWidth: 0,
        atlasHeight: 0,
        mapCols: 20,
        mapRows: 10,
        mapTiles: Object.freeze(Array(200).fill(null))
    });
}

export function inBounds(x, y, cols, rows) {
    return Number.isInteger(x) && Number.isInteger(y) &&
        x >= 0 && y >= 0 && x < cols && y < rows;
}

export function atlasContains(state, x, y) {
    return inBounds(x, y, Math.floor(state.atlasWidth / state.tileSize),
        Math.floor(state.atlasHeight / state.tileSize));
}

export function reducer(state, action) {
    switch (action.type) {
        case "SET_TILE_SIZE": {
            const size = Number(action.size);
            if (!Number.isInteger(size) || size < 1 || size > 128 ||
                size === state.tileSize) {
                return state;
            }
            // A new source grid changes the meaning of every tile coordinate.
            return Object.freeze({...state, tileSize: size, selectedTile: null,
                mapTiles: Object.freeze(state.mapTiles.map(() => null))});
        }
        case "ATLAS_READY": {
            if (action.source !== state.selectedTileset ||
                !Number.isInteger(action.width) || !Number.isInteger(action.height) ||
                action.width < 1 || action.height < 1 ||
                action.width > 2048 || action.height > 2048) {
                return state;
            }
            if (state.atlasWidth === action.width && state.atlasHeight === action.height) {
                return state;
            }
            return Object.freeze({...state, atlasWidth: action.width,
                atlasHeight: action.height});
        }
        case "SET_SELECTED_TILESET": {
            if (typeof action.source !== "string" || !action.source ||
                action.source === state.selectedTileset) {
                return state;
            }
            return Object.freeze({...state, selectedTileset: action.source,
                atlasWidth: 0, atlasHeight: 0, selectedTile: null,
                mapTiles: Object.freeze(state.mapTiles.map(() => null))});
        }
        case "SET_SELECTED_TILE": {
            const {x, y} = action;
            if (!atlasContains(state, x, y) ||
                (state.selectedTile?.x === x && state.selectedTile?.y === y)) {
                return state;
            }
            return Object.freeze({...state, selectedTile: Object.freeze({x, y})});
        }
        case "PAINT_TILE": {
            const {x, y} = action;
            if (!state.selectedTile || !inBounds(x, y, state.mapCols, state.mapRows)) {
                return state;
            }
            const index = y * state.mapCols + x;
            const previous = state.mapTiles[index];
            if (previous?.x === state.selectedTile.x && previous?.y === state.selectedTile.y) {
                return state;
            }
            const mapTiles = state.mapTiles.slice();
            mapTiles[index] = state.selectedTile;
            return Object.freeze({...state, mapTiles: Object.freeze(mapTiles)});
        }
        default:
            return state;
    }
}
