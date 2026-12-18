import { drawTerrain, blockedTile, loadTileImages } from '../engine/world.js';
import { depthSort } from '../engine/rendering.js';
import { drawAnimatedSprite } from '../engine/animation.js';
import { compileProject } from '../engine/project.js';
import '../engine/rpg.js';
import { createStudyProject, studies, studyHasActor } from '../../examples/study-maps.js';
import { studyDescriptor } from '../../examples/tilemap-study.js';

export function moveCollision(map, tileset, source, target, protectedCells, isBlocked) {
    if (!source || !target || !map.tiles[source.y]?.[source.x] ||
        !map.tiles[target.y]?.[target.x] || !isBlocked(map, tileset, source.x, source.y)) {
        return false;
    }
    if (isBlocked(map, tileset, target.x, target.y) ||
        protectedCells.has(target.x + ',' + target.y)) {
        return false;
    }
    // Explicit overrides move the collision, not the underlying tile or artwork.
    map.layers ??= {};
    map.layers.collision ??= map.tiles.map(row => Array.from(row, () => null));
    map.layers.collision[source.y][source.x] = false;
    map.layers.collision[target.y][target.x] = true;
    return true;
}

export function setCollision(map, tileset, cell, blocked, protectedCells, isBlocked) {
    if (!cell || !map.tiles[cell.y]?.[cell.x] ||
        isBlocked(map, tileset, cell.x, cell.y) === blocked ||
        (blocked && protectedCells.has(cell.x + ',' + cell.y))) {
        return false;
    }
    map.layers ??= {};
    map.layers.collision ??= map.tiles.map(row => Array.from(row, () => null));
    map.layers.collision[cell.y][cell.x] = blocked;
    return true;
}

function protectedPositions(project, mapId) {
    const cells = new Set();
    const add = (x, y) => cells.add(x + ',' + y);
    const spawn = project.scenario.spawn;
    if (spawn.map === mapId) {
        add(spawn.x, spawn.y);
    }
    for (const [id, map] of Object.entries(project.world.maps)) {
        for (const event of map.events) {
            if (id === mapId && event.pass) {
                add(event.x, event.y);
            }
            if (event.to?.map === mapId) {
                add(event.to.x, event.to.y);
            }
        }
    }
    return cells;
}

function paintMap(context, map, tileset, images, presentation, events) {
    const size = tileset.tileSize;
    context.imageSmoothingEnabled = false;
    context.fillStyle = presentation.palette[3];
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);

    // Match the game: ground, depth-sorted props and actors, then foreground.
    const queue = [];
    drawTerrain(context, map, tileset, images, 0, 0, 0, {
        objects: false,
        foreground: false,
    });
    drawTerrain(context, map, tileset, images, 0, 0, 0, {
        background: false,
        foreground: false,
    }, null, queue);

    for (const event of events) {
        const x = Math.round((event.x + 0.5) * size);
        const y = Math.round((event.y + 1) * size);
        queue.push({
            depth: y,
            draw() {
                if (event.sprite === 'door') {
                    context.fillStyle = '#f4d58b';
                    context.fillRect(x - 4, y - 8, 8, 2);
                    context.fillRect(x - 2, y - 6, 4, 2);
                    context.fillRect(x - 1, y - 4, 2, 2);
                    return;
                }
                drawAnimatedSprite(context, presentation.animations?.[event.sprite], images, x, y, 0);
            },
        });
    }
    for (const item of depthSort(queue)) {
        item.draw();
    }
    drawTerrain(context, map, tileset, images, 0, 0, 0, {
        background: false,
        objects: false,
    });
}

async function mount(root) {
    const status = root.querySelector('[data-status]');
    const select = root.querySelector('[data-map]');
    const viewport = root.querySelector('[data-viewport]');
    const canvas = root.querySelector('canvas');
    const context = canvas.getContext('2d');
    const backdrop = document.createElement('canvas');
    const backdropContext = backdrop.getContext('2d');
    const overlay = root.querySelector('[data-overlay]');
    const zoom = root.querySelector('[data-zoom]');
    const pan = root.querySelector('[data-pan]');
    const reset = root.querySelector('[data-reset]');
    const download = root.querySelector('[data-download]');
    const tool = root.querySelector('[data-tool]');
    const versionSelect = root.querySelector('[data-version]');
    const versionName = root.querySelector('[data-version-name]');
    const versionStatus = root.querySelector('[data-version-status]');
    const saveNew = root.querySelector('[data-save-new]');
    const updateVersion = root.querySelector('[data-update-version]');
    const deleteVersion = root.querySelector('[data-delete-version]');
    const store = ConsoleWrapper.mapVersions;
    const format = 'willowbrook-map-v1';

    const projectURL = new URL('./project.json', import.meta.url);
    const response = await fetch(projectURL, { cache: 'no-cache' });
    if (!response.ok) {
        throw Error('Cannot load Willowbrook project.');
    }
    const willowbrook = await response.json();
    const gameSelect = root.querySelector('[data-game]');
    const requestedId = new URL(window.location.href).searchParams.get('game');
    const study = Object.hasOwn(studies, requestedId) ? studies[requestedId] : null;
    const original = study ? createStudyProject(willowbrook, requestedId) : willowbrook;
    for (const [id, name] of [
        [willowbrook.id, willowbrook.scenario.title],
        ...Object.entries(studies).map(([id, entry]) => [id, entry.name]),
    ]) {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = name;
        gameSelect.append(option);
    }
    gameSelect.value = original.id;
    gameSelect.addEventListener('change', () => {
        const url = new URL(window.location.href);
        if (gameSelect.value === willowbrook.id) {
            url.searchParams.delete('game');
        } else {
            url.searchParams.set('game', gameSelect.value);
        }
        window.location.assign(url.href);
    });
    const project = structuredClone(original);
    const definition = compileProject(project);
    const game = new globalThis.TileRPG(definition);
    const tileset = definition.tileset;
    const size = tileset.tileSize;
    const images = loadTileImages(tileset, projectURL);
    await Promise.all(Object.entries(images).map(async ([id, image]) => {
        try {
            await image.decode();
        } catch {
            throw Error('Cannot load map artwork: ' + id);
        }
    }));

    let mapId = project.scenario.spawn.map;
    let map = definition.maps[mapId];
    let protectedCells = protectedPositions(project, mapId);
    let drag = null;
    const selectedVersions = new Map();
    const dirtyMaps = new Set();

    for (const [id, entry] of Object.entries(definition.maps)) {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = entry.name;
        select.append(option);
    }
    select.value = mapId;

    function fitCanvas() {
        const dpr = window.devicePixelRatio || 1;
        let scale = Number(zoom.value);
        if (zoom.value === 'fit') {
            const available = viewport.clientWidth;
            if (available <= 0) {
                return;
            }
            const wholePixels = Math.floor(available * dpr / canvas.width);
            scale = wholePixels >= 1 ? wholePixels / dpr : available / canvas.width;
        }
        canvas.style.width = canvas.width * scale + 'px';
        canvas.style.height = canvas.height * scale + 'px';
    }

    function drawBox(cell, fill, stroke) {
        const x = cell.x * size;
        const y = cell.y * size;
        context.fillStyle = fill;
        context.fillRect(x, y, size, size);
        context.strokeStyle = stroke;
        context.lineWidth = 1;
        context.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    }

    function validTarget(cell) {
        return cell && !blockedTile(map, tileset, cell.x, cell.y) &&
            !protectedCells.has(cell.x + ',' + cell.y);
    }

    function draw() {
        context.imageSmoothingEnabled = false;
        context.drawImage(backdrop, 0, 0);
        if (!overlay.checked) {
            return;
        }
        for (let y = 0; y < map.tiles.length; y++) {
            for (let x = 0; x < map.tiles[y].length; x++) {
                if (blockedTile(map, tileset, x, y)) {
                    drawBox({ x, y }, '#ed414840', '#ff7278');
                }
            }
        }
        if (drag) {
            drawBox(drag.source, '#ffdf6660', '#ffe36b');
            if (drag.target) {
                if (validTarget(drag.target)) {
                    drawBox(drag.target, '#31d9a080', '#9dffdc');
                } else {
                    drawBox(drag.target, '#ff202070', '#ffffff');
                }
            }
        }
    }

    function cancelDrag() {
        if (!drag) {
            return;
        }
        const pointerId = drag.pointerId;
        drag = null;
        if (canvas.hasPointerCapture(pointerId)) {
            canvas.releasePointerCapture(pointerId);
        }
        draw();
    }

    function refreshVersions() {
        const chosen = selectedVersions.get(mapId) || '';
        versionSelect.replaceChildren();
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'Original / new draft';
        versionSelect.append(option);
        for (const record of store.list(project.id, mapId)) {
            if (record.format !== format) {
                continue;
            }
            const entry = document.createElement('option');
            entry.value = record.version;
            entry.textContent = record.version;
            versionSelect.append(entry);
        }
        versionSelect.value = chosen;
        if (versionSelect.selectedIndex < 0) {
            versionSelect.value = '';
            selectedVersions.delete(mapId);
        }
        const active = store.settings(project.id);
        const activeVersion = active.selections.find(s => s.mapId === mapId)?.version;
        versionStatus.textContent = (dirtyMaps.has(mapId) ? 'Unsaved changes. ' : '') +
            (active.enabled && activeVersion ? 'Game debug version: ' + activeVersion : 'Game uses original map.');
        updateVersion.disabled = deleteVersion.disabled = !versionSelect.value;
    }

    function safeVersionAction(action) {
        try {
            action();
        } catch (error) {
            versionStatus.textContent = error.message;
        }
    }

    function markDirty() {
        dirtyMaps.add(mapId);
        safeVersionAction(refreshVersions);
    }

    function validateMap(candidate) {
        const checked = structuredClone(project);
        checked.world.maps[mapId] = structuredClone(candidate);
        compileProject(checked);
        if (study && studyDescriptor(original).validate(candidate) === false) {
            throw Error('This map is incompatible with the selected example.');
        }
    }

    function showMap() {
        cancelDrag();
        mapId = select.value;
        map = definition.maps[mapId];
        protectedCells = protectedPositions(project, mapId);
        canvas.width = backdrop.width = map.tiles[0].length * size;
        canvas.height = backdrop.height = map.tiles.length * size;

        // Use initial eligible events, with no running simulation or player HUD.
        game.state.map = mapId;
        const events = game.events();
        if (project.scenario.spawn.map === mapId && (!study || studyHasActor(study))) {
            events.push({ ...project.scenario.spawn, sprite: 'back' });
        }
        paintMap(backdropContext, map, tileset, images, project.presentation, events);
        fitCanvas();
        viewport.scrollLeft = 0;
        viewport.scrollTop = 0;
        draw();
        status.textContent = map.name + ': choose Move, Add or Remove.';
        safeVersionAction(refreshVersions);
    }

    function point(event) {
        // Convert displayed CSS pixels (including zoom and scrolling) to map cells.
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor((event.clientX - rect.left) * canvas.width / rect.width / size);
        const y = Math.floor((event.clientY - rect.top) * canvas.height / rect.height / size);
        if (x < 0 || y < 0 || x >= map.tiles[0].length || y >= map.tiles.length) {
            return null;
        }
        return { x, y };
    }

    canvas.addEventListener('pointerdown', event => {
        if (pan.checked || !overlay.checked || drag || event.button !== 0) {
            return;
        }
        const source = point(event);
        if (!source) {
            return;
        }
        event.preventDefault();
        if (tool.value !== 'move') {
            const changed = setCollision(map, tileset, source, tool.value === 'add', protectedCells, blockedTile);
            if (changed) {
                markDirty();
                draw();
                status.textContent = (tool.value === 'add' ? 'Added' : 'Removed') +
                    ' collision at (' + source.x + ', ' + source.y + ').';
            } else {
                status.textContent = 'No change: this tile is already in that state or is protected.';
            }
            return;
        }
        if (!blockedTile(map, tileset, source.x, source.y)) {
            return;
        }
        canvas.setPointerCapture(event.pointerId);
        drag = { source, target: source, pointerId: event.pointerId };
        draw();
    });
    canvas.addEventListener('pointermove', event => {
        if (drag?.pointerId !== event.pointerId) {
            return;
        }
        drag.target = point(event);
        draw();
    });
    canvas.addEventListener('pointerup', event => {
        if (drag?.pointerId !== event.pointerId) {
            return;
        }
        const source = drag.source;
        const target = point(event);
        const moved = moveCollision(map, tileset, source, target, protectedCells, blockedTile);
        cancelDrag();
        if (moved) {
            markDirty();
            status.textContent = 'Moved (' + source.x + ', ' + source.y + ') to (' +
                target.x + ', ' + target.y + ').';
        } else {
            status.textContent = 'No change. Drop on a walkable, unprotected cell.';
        }
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
        canvas.addEventListener(type, event => {
            if (drag?.pointerId === event.pointerId) {
                cancelDrag();
            }
        });
    }
    canvas.addEventListener('contextmenu', event => {
        if (!pan.checked) {
            event.preventDefault();
        }
    });
    window.addEventListener('blur', cancelDrag);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelDrag();
        }
    });

    select.addEventListener('change', showMap);
    tool.addEventListener('change', () => {
        cancelDrag();
        status.textContent = tool.value === 'move' ? 'Drag red boxes to move them.' :
            tool.value === 'add' ? 'Tap a walkable cell to add collision.' : 'Tap a red cell to remove collision.';
    });
    versionSelect.addEventListener('change', () => safeVersionAction(() => {
        const previous = selectedVersions.get(mapId) || '';
        const next = versionSelect.value;
        if (dirtyMaps.has(mapId) && !window.confirm('Discard unsaved changes to this map?')) {
            versionSelect.value = previous;
            return;
        }
        let candidate;
        try {
            const record = next ? store.get(project.id, mapId, next) : null;
            if (next && (!record || record.format !== format)) {
                throw Error('Saved map version is unavailable.');
            }
            candidate = structuredClone(record?.data ?? original.world.maps[mapId]);
            validateMap(candidate);
        } catch (error) {
            versionSelect.value = previous;
            throw error;
        }
        cancelDrag();
        definition.maps[mapId] = candidate;
        selectedVersions.set(mapId, next);
        dirtyMaps.delete(mapId);
        showMap();
        status.textContent = next ? 'Loaded ' + next + '.' : 'Loaded original map.';
    }));
    function saveVersion(name, replace) {
        validateMap(map);
        const record = store.save(project.id, mapId, name, format, map, { replace });
        selectedVersions.set(mapId, record.version);
        dirtyMaps.delete(mapId);
        versionName.value = '';
        refreshVersions();
        status.textContent = 'Saved ' + record.version + '. Select it in the game console settings.';
    }
    saveNew.addEventListener('click', () => safeVersionAction(() => saveVersion(versionName.value, false)));
    updateVersion.addEventListener('click', () => safeVersionAction(() => {
        const version = selectedVersions.get(mapId);
        if (version && window.confirm('Overwrite saved version "' + version + '"?')) {
            saveVersion(version, true);
        }
    }));
    deleteVersion.addEventListener('click', () => safeVersionAction(() => {
        const version = selectedVersions.get(mapId);
        if (!version || !window.confirm('Delete saved version "' + version + '"?')) {
            return;
        }
        store.remove(project.id, mapId, version);
        selectedVersions.delete(mapId);
        markDirty();
        status.textContent = 'Deleted saved version. Current map remains an unsaved draft.';
    }));
    window.addEventListener('beforeunload', event => {
        if (dirtyMaps.size) {
            event.preventDefault();
            event.returnValue = '';
        }
    });
    zoom.addEventListener('change', () => {
        cancelDrag();
        fitCanvas();
    });
    overlay.addEventListener('change', () => {
        cancelDrag();
        draw();
    });
    pan.addEventListener('change', () => {
        cancelDrag();
        canvas.classList.toggle('collision-pan', pan.checked);
        status.textContent = pan.checked ?
            'Pan mode: swipe or scroll to explore a zoomed map.' :
            'Edit mode: drag red collision tiles.';
    });
    reset.addEventListener('click', () => {
        cancelDrag();
        const initial = original.world.maps[mapId].layers?.collision;
        if (initial) {
            map.layers ??= {};
            map.layers.collision = structuredClone(initial);
        } else if (map.layers) {
            delete map.layers.collision;
        }
        markDirty();
        draw();
        status.textContent = 'Restored original collision for ' + map.name + '.';
    });
    download.addEventListener('click', () => {
        try {
            const exported = structuredClone(project);
            // Keep experimental game saves separate from the original Willowbrook.
            exported.id = 'willowbrook-collision-lab';
            compileProject(exported);
            const blob = new Blob([JSON.stringify(exported, null, 4)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'willowbrook-collision-lab.json';
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            status.textContent = 'Exported project. Import it on the Willowbrook game page.';
        } catch (error) {
            status.textContent = 'Export failed: ' + error.message;
        }
    });

    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(fitCanvas).observe(viewport);
    } else {
        window.addEventListener('resize', fitCanvas);
    }
    showMap();
    for (const control of root.querySelectorAll('button, select, input')) {
        control.disabled = false;
    }
    updateVersion.disabled = deleteVersion.disabled = !versionSelect.value;
    download.hidden = Boolean(study);
}

const root = document.querySelector('[data-collision-lab]');
if (root) {
    mount(root).catch(error => {
        root.querySelector('[data-status]').textContent = error.message;
    });
}
