// Rectangles use world pixels and exclusive right and bottom edges.
export function intersects(first, second) {
    return (
        first.x < second.x + second.w &&
        first.x + first.w > second.x &&
        first.y < second.y + second.h &&
        first.y + first.h > second.y
    );
}

export function tileBounds(view, tileSize, columns, rows, padding = 0) {
    const clamp = (value, maximum) => Math.max(0, Math.min(maximum, value));

    return {
        x0: clamp(Math.floor(view.x / tileSize) - padding, columns),
        y0: clamp(Math.floor(view.y / tileSize) - padding, rows),
        x1: clamp(Math.ceil((view.x + view.w) / tileSize) + padding, columns),
        y1: clamp(Math.ceil((view.y + view.h) / tileSize) + padding, rows),
    };
}

export function spriteBounds(clip, x, y) {
    const [width, height] = clip?.drawSize || clip?.frames?.[0]?.slice(2) || [16, 16];
    const [anchorX, anchorY] = clip?.anchor || [width / 2, height];
    const horizontalAnchor = clip?.flipX ? width - anchorX : anchorX;

    return { x: x - horizontalAnchor, y: y - anchorY, w: width, h: height };
}

export function depthSort(items) {
    return items.sort((first, second) => first.depth - second.depth);
}

function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

export function createChunkCache({
    chunkSize = 8,
    maxChunks = 64,
    prefetchBudget = 1,
    makeCanvas = createCanvas,
} = {}) {
    if (
        !Number.isInteger(chunkSize) || chunkSize < 1 ||
        !Number.isInteger(maxChunks) || maxChunks < 1 ||
        !Number.isInteger(prefetchBudget) || prefetchBudget < 0
    ) {
        throw Error('Invalid cache settings');
    }

    const cache = new Map();
    let sourceMap = null;
    const stats = { hits: 0, misses: 0, prefetched: 0, draws: 0, chunks: 0 };

    function clear() {
        cache.clear();
        sourceMap = null;
    }

    function draw(context, map, tileSize, view, top, paint) {
        if (sourceMap !== map) {
            clear();
            sourceMap = map;
        }

        Object.assign(stats, { hits: 0, misses: 0, prefetched: 0, draws: 0 });

        const chunkPixels = tileSize * chunkSize;
        const columns = Math.ceil(map.tiles[0].length / chunkSize);
        const rows = Math.ceil(map.tiles.length / chunkSize);
        const visible = tileBounds(view, chunkPixels, columns, rows);
        const nearby = tileBounds(view, chunkPixels, columns, rows, 1);

        function getChunk(column, row) {
            const key = column + ',' + row;

            // Map insertion order doubles as a least-recently-used queue.
            if (cache.has(key)) {
                const canvas = cache.get(key);
                cache.delete(key);
                cache.set(key, canvas);
                stats.hits++;
                return canvas;
            }

            const worldX = column * chunkPixels;
            const worldY = row * chunkPixels;
            const width = Math.min(chunkPixels, map.tiles[0].length * tileSize - worldX);
            const height = Math.min(chunkPixels, map.tiles.length * tileSize - worldY);
            const canvas = makeCanvas(width, height);
            const chunkContext = canvas.getContext('2d');

            chunkContext.imageSmoothingEnabled = false;
            paint(chunkContext, { x: worldX, y: worldY, w: width, h: height });

            cache.set(key, canvas);
            stats.misses++;

            while (cache.size > maxChunks) {
                cache.delete(cache.keys().next().value);
            }

            return canvas;
        }

        // Draw the visible region before spending time on neighboring chunks.
        for (let row = visible.y0; row < visible.y1; row++) {
            for (let column = visible.x0; column < visible.x1; column++) {
                const canvas = getChunk(column, row);
                context.drawImage(
                    canvas,
                    column * chunkPixels - view.x,
                    row * chunkPixels - view.y + top,
                );
                stats.draws++;
            }
        }

        // Limit speculative work so prefetching cannot build the whole map at once.
        for (let row = nearby.y0; row < nearby.y1 && stats.prefetched < prefetchBudget; row++) {
            for (let column = nearby.x0; column < nearby.x1 && stats.prefetched < prefetchBudget; column++) {
                const isVisible =
                    column >= visible.x0 && column < visible.x1 &&
                    row >= visible.y0 && row < visible.y1;

                if (isVisible || cache.has(column + ',' + row)) {
                    continue;
                }

                getChunk(column, row);
                stats.prefetched++;
            }
        }

        stats.chunks = cache.size;
        return stats;
    }

    return { draw, clear, stats };
}

// Center the player's tile, even at map edges. Keep the camera on integer pixels.
export function centeredTileView(position, tileSize, width, height) {
    return {
        x: Math.round((position.x + 0.5) * tileSize - width / 2),
        y: Math.round((position.y + 0.5) * tileSize - height / 2),
        w: width,
        h: height,
    };
}

// Follow the target without exposing space beyond maps larger than the viewport.
export function boundedTileView(position, tileSize, width, height, columns, rows) {
    const view = centeredTileView(position, tileSize, width, height);
    const bound = (offset, extent, viewport) => {
        if (extent < viewport) {
            return Math.round((extent - viewport) / 2);
        }
        return Math.max(0, Math.min(extent - viewport, offset));
    };
    return {
        ...view,
        x: bound(view.x, columns * tileSize, width),
        y: bound(view.y, rows * tileSize, height),
    };
}
