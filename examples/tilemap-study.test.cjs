const assert = require('node:assert/strict');
const original = require('../games/willowbrook/project.json');

(async () => {
    const { studies, createStudyProject } = await import('./study-maps.js');
    const { studyDescriptor, canOccupy, cameraPosition } = await import('./tilemap-study.js');
    const { compileProject } = await import('../games/engine/project.js');
    const { blockedTile } = await import('../games/engine/world.js');
    const { createMapStore, resolveMaps } = require('./console-wrapper/console-wrapper.js');
    const records = new Map();
    const store = createMapStore(() => ({
        getItem: key => records.get(key) ?? null,
        setItem: (key, value) => records.set(key, value),
    }));
    for (const [id, study] of Object.entries(studies)) {
        const project = createStudyProject(original, id);
        const map = compileProject(project).maps.main;
        const descriptor = studyDescriptor(project);
        assert.equal(descriptor.validate(map), true);
        const x = (study.spawn[0] + 0.5) * 16;
        const y = (study.spawn[1] + 0.5) * 16;
        assert.equal(canOccupy(map, project.tilesets, x, y), true);
        const camera = cameraPosition(map, 16, study.width, study.height, 9999, 9999);
        assert.equal(camera.x, Math.max(0, map.tiles[0].length * 16 - study.width));
        assert.equal(camera.y, Math.max(0, map.tiles.length * 16 - study.height));

        const edited = structuredClone(map);
        edited.layers ??= {};
        edited.layers.collision ??= map.tiles.map(row => Array.from(row, () => null));
        const cell = map.tiles.flatMap((row, y) => Array.from(row, (_, x) => ({ x, y })))
            .find(c => !blockedTile(map, project.tilesets, c.x, c.y) &&
                (c.x !== study.spawn[0] || c.y !== study.spawn[1]));
        edited.layers.collision[cell.y][cell.x] = true;
        store.save(id, 'main', 'Edited', descriptor.format, edited);
        store.configure(id, true, [{ mapId: 'main', version: 'Edited' }]);
        const session = resolveMaps(id, { main: descriptor }, store);
        assert.equal(session.warnings.length, 0);
        assert.equal(canOccupy(session.maps.main, project.tilesets,
            (cell.x + 0.5) * 16, (cell.y + 0.5) * 16), false);
        assert.equal(blockedTile(map, project.tilesets, cell.x, cell.y), false);
    }
    console.log('All six Willowbrook study maps and debug injection passed.');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
