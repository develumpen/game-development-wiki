import {
    tileBounds,
    intersects
}from'./rendering.js';
export function blockedTile(map, tileset, x, y) {
    const t = map.tiles[y]?.[x];
    if (!t) return true;
    const override = map.layers?.collision?.[y]?.[x];
    return override === true || override === false ? override: !!tileset.tiles[t]?.solid;
}
/* JSON map and tileset contract. No game-specific identifiers. */
export function compileWorld(world, tileset, {validateEvents = true} = {}) {
    if (world.version !== 1 || tileset.version !== 1 || !Number.isInteger(tileset.tileSize) || tileset.tileSize < 1) throw Error('Unsupported map format');
    const maps = world.maps, worldLayout = {
    }, solid = Object.keys(tileset.tiles).filter(k => tileset.tiles[k].solid);
    for (const[id, m]of Object.entries(maps)) {
        if (!m.tiles?.length || !m.tiles[0].length || !tileset.sets[m.tileset] || !Number.isFinite(m.world?.x) || !Number.isFinite(m.world?.y)) throw Error('Invalid map ' + id);
        if (m.tiles.some(row => row.length !== m.tiles[0].length || [...row].some(t => !Object.hasOwn(tileset.tiles, t)))) throw Error('Invalid tiles in ' + id);
        for (const layer of['background', 'objects', 'foreground', 'collision']) {
            const grid = m.layers?.[layer];
            if (!grid) continue;
            if (!Array.isArray(grid) || grid.length !== m.tiles.length || grid.some(row => !Array.isArray(row) || row.length !== m.tiles[0].length)) throw Error('Invalid layer ' + id + '/' + layer);
            for (const row of grid) for (const cell of row) if (cell !== null && (layer === 'collision' ? typeof cell !== 'boolean': !cell.rect || cell.rect.length !== 4 || !cell.rect.every(Number.isInteger) || cell.rect.some(n => n < 0) || !cell.rect[2] || !cell.rect[3] || !Object.hasOwn(tileset.images, cell.image))) throw Error('Invalid layer cell ' + id + '/' + layer);
        }
        worldLayout[id] = m.world;
        for (const event of validateEvents ? m.events : []) {
            if (!Number.isInteger(event.x) || !Number.isInteger(event.y) || !m.tiles[event.y]?.[event.x]) throw Error('Invalid event ' + id);
            if (event.to && (!maps[event.to.map]?.tiles[event.to.y]?.[event.to.x] || blockedTile(maps[event.to.map], tileset, event.to.x, event.to.y))) throw Error('Invalid gate ' + id);
        }
    }
    return {
        maps,
        worldLayout,
        solid,
        tileset
    };
}
export async function loadWorld(worldURL, tilesetURL) {
    const read = async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error('Cannot load ' + url);
        return response.json();
    };
    return compileWorld(...await Promise.all([read(worldURL), read(tilesetURL)]));
}
export function drawTerrain(context, map, tileset, images, cameraX, cameraY, top = 0, visible = {
}, viewport = null, objectQueue = null) {
    const size = tileset.tileSize, set = tileset.sets[map.tileset];
    const view = viewport || {
        x: cameraX,
        y: cameraY,
        w: map.tiles[0].length * size,
        h: map.tiles.length * size
    };
    const bounds = tileBounds(view, size, map.tiles[0].length, map.tiles.length);
    const cells = visitCell => {
        for (let j = bounds.y0; j < bounds.y1; j++) for (let i = bounds.x0; i < bounds.x1; i++) visitCell(map.tiles[j][i], i, j);
    };
    const draw = (tileSpec, x, y, w = size, h = size) => {
        const image = images[tileSpec.image];
        if (image?.complete && image.naturalWidth) context.drawImage(image, ...tileSpec.rect, x, y, w, h);
    };
    if (visible.background !== false) cells((t, i, j) => {
        const x = i * size - cameraX, y = j * size + top - cameraY;
        draw(set.floor, x, y);
        const connected = set.connected?.[t];
        if (connected) {
            const same = (a, b) => map.tiles[b]?.[a] === t;
            const l = same(i - 1, j), r = same(i + 1, j), u = same(i, j - 1), d = same(i, j + 1);
            // Three-by-three outer edge atlas. Narrow runs retain their opaque middle.
            const col = !l && r ? 0: l && !r ? 2: 1, rowIndex = !u && d ? 0: u && !d ? 2: 1;
            if (col === 1 && rowIndex === 1) draw(set.tiles[t], x, y);
            else draw({
                image: connected.image,
                rect: [col * size, rowIndex * size, size, size]
            }, x, y);
        } else if (set.tiles[t]) draw(set.tiles[t], x, y);
        else if (t === '.' && set.floorDetails?.length && (i * 17 + j * 31) % 19 === 0) draw(set.floorDetails[(i + j) % set.floorDetails.length], x, y);
    });
    if (visible.background !== false) cells((t, i, j) => {
        const tileSpec = map.layers?.background?.[j]?.[i];
        if (tileSpec) draw(tileSpec, i * size - cameraX, j * size + top - cameraY);
    });
    if (visible.objects !== false) {
        // Expand candidate bounds by the largest decoration reach, then test exact rectangles.
        const specs = Object.values(set.decorations || {
        }), padding = Math.ceil(Math.max(0, ...specs.map(s => Math.max(...(s.offset || [0, 0]).map(Math.abs), (s.drawSize?.[0] ?? s.rect[2]) + Math.abs(s.offset?.[0] || 0), (s.drawSize?.[1] ?? s.rect[3]) + Math.abs(s.offset?.[1] || 0)))) / size);
        const b = tileBounds(view, size, map.tiles[0].length, map.tiles.length, padding);
        const queueDecoration = (tileSpec, i, j, ox = 0, oy = 0, width = size, height = size) => {
            const x = i * size + ox, y = j * size + oy;
            if (!intersects({
                x,
                y,
                w: width,
                h: height
            }, view)) return;
            const item = {
                depth: y + height,
                draw: () => draw(tileSpec, x - cameraX, y + top - cameraY, width, height)
            };
            if (objectQueue) objectQueue.push(item);
            else item.draw();
        };
        for (let j = b.y0; j < b.y1; j++) for (let i = b.x0; i < b.x1; i++) {
            const t = map.tiles[j][i], tileSpec = set.decorations?.[t];
            if (tileSpec && !(tileSpec.anchor === 'group' && (map.tiles[j][i - 1] === t || map.tiles[j - 1]?.[i] === t))) {
                const[ox, oy] = tileSpec.offset || [0, 0];
                const [width, height] = tileSpec.drawSize || tileSpec.rect.slice(2);
                queueDecoration(tileSpec, i, j, ox, oy, width, height);
            }
        }
        cells((t, i, j) => {
            const tileSpec = map.layers?.objects?.[j]?.[i];
            if (tileSpec) queueDecoration(tileSpec, i, j);
        });
    }
    if (visible.foreground !== false) cells((t, i, j) => {
        const tileSpec = map.layers?.foreground?.[j]?.[i];
        if (tileSpec) draw(tileSpec, i * size - cameraX, j * size + top - cameraY);
    });
}
export function loadTileImages(tileset, baseURL) {
    return Object.fromEntries(Object.entries(tileset.images).map(([id, path]) => {
        const image = new Image();
        image.src = new URL(path, baseURL).href;
        return [id, image];
    }));
}
