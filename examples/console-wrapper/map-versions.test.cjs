const { createMapStore, resolveMaps, exampleMapDescriptor } = require('./console-wrapper.js');

function regression(createMapStore, resolveMaps, exampleMapDescriptor) {
    const cache = new Map();
    const backend = { getItem: k => cache.get(k) ?? null, setItem: (k, v) => cache.set(k, v) };
    const store = createMapStore(() => backend);
    const check = (condition, label) => { if (!condition) { throw Error('Test failed: ' + label); } };
    const descriptors = { town: { data: { tiles: [0] }, format: 'test-v1', validate: d => d.tiles.length === 1 } };
    store.save('game-a', 'town', 'One', 'test-v1', { tiles: [1] });
    store.save('game-a', 'town', 'Two', 'test-v1', { tiles: [2] });
    store.save('game-a', 'farm', 'One', 'test-v1', { tiles: [3] });
    store.save('game-b', 'town', 'One', 'test-v1', { tiles: [4] });
    check(store.list('game-a', 'town').length === 2, 'game/map isolation');
    check(resolveMaps('game-a', descriptors, store).maps.town.tiles[0] === 0, 'debug off');
    store.configure('game-a', true, [{ mapId: 'town', version: 'One' }]);
    const session = resolveMaps('game-a', descriptors, store);
    check(session.maps.town.tiles[0] === 1, 'injection');
    session.maps.town.tiles[0] = 8;
    check(store.get('game-a', 'town', 'One').data.tiles[0] === 1, 'detached data');
    store.save('game-a', 'town', 'One', 'test-v1', { tiles: [5] }, { replace: true });
    check(resolveMaps('game-a', descriptors, store).maps.town.tiles[0] === 5, 'update');
    store.save('game-a', 'town', 'One', 'test-v1', { tiles: [] }, { replace: true });
    check(resolveMaps('game-a', descriptors, store).maps.town.tiles[0] === 0, 'invalid fallback');
    store.remove('game-a', 'town', 'One');
    check(store.settings('game-a').selections.length === 0 && store.get('game-b', 'town', 'One').data.tiles[0] === 4, 'delete and isolation');
    check(exampleMapDescriptor({ layers: [[1,2],[0,3]] }).validate({ layers: [[1,2],[0,5]] }), 'example valid');
    check(!exampleMapDescriptor({ tiles: [1,2] }).validate({ tiles: [9,2] }), 'example invalid');
    const unavailable = createMapStore(() => { throw Error('Blocked'); });
    check(resolveMaps('game-a', descriptors, unavailable).maps.town.tiles[0] === 0, 'unavailable fallback');
}

regression(createMapStore, resolveMaps, exampleMapDescriptor);
console.log('Map version regression tests passed.');
