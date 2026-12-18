import test from "node:test";
import assert from "node:assert/strict";
import {Store, initialState, reducer} from "./store.mjs";

function ready() {
    const store = new Store(initialState("atlas"), reducer);
    store.dispatch({type: "ATLAS_READY", source: "atlas", width: 96, height: 64});
    return store;
}

test("invalid sizes and unchanged actions preserve state identity", () => {
    const store = ready();
    const original = store.getState();
    for (const size of [0, -1, 1.5, Infinity, "", 129, 32]) {
        store.dispatch({type: "SET_TILE_SIZE", size});
        assert.equal(store.getState(), original);
    }
});

test("selection and painting are immutable and bounded", () => {
    const store = ready();
    store.dispatch({type: "SET_SELECTED_TILE", x: 2, y: 1});
    const before = store.getState();
    store.dispatch({type: "PAINT_TILE", x: 19, y: 9});
    assert.equal(before.mapTiles[199], null);
    assert.deepEqual(store.getState().mapTiles[199], {x: 2, y: 1});
    const after = store.getState();
    store.dispatch({type: "PAINT_TILE", x: 20, y: 9});
    store.dispatch({type: "SET_SELECTED_TILE", x: 3, y: 1});
    assert.equal(store.getState(), after);
    assert.throws(() => { after.mapTiles[199].x = 7; }, TypeError);
});

test("changing source grid clears obsolete coordinates", () => {
    const store = ready();
    store.dispatch({type: "SET_SELECTED_TILE", x: 0, y: 0});
    store.dispatch({type: "PAINT_TILE", x: 0, y: 0});
    store.dispatch({type: "SET_TILE_SIZE", size: "16"});
    assert.equal(store.getState().tileSize, 16);
    assert.equal(store.getState().selectedTile, null);
    assert.ok(store.getState().mapTiles.every(tile => tile === null));
});

test("subscriptions ignore no-op actions and can be removed", () => {
    const store = ready();
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.dispatch({type: "UNKNOWN"});
    store.dispatch({type: "SET_TILE_SIZE", size: 16});
    unsubscribe();
    store.dispatch({type: "SET_TILE_SIZE", size: 8});
    assert.equal(calls, 1);
});

test("stale image metadata is rejected", () => {
    const store = ready();
    store.dispatch({type: "SET_SELECTED_TILESET", source: "other"});
    const state = store.getState();
    store.dispatch({type: "ATLAS_READY", source: "atlas", width: 96, height: 64});
    assert.equal(store.getState(), state);
});
