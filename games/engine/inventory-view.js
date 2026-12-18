// Inventory presentation only: navigation and item use remain in the RPG runtime.
export function drawItemIcon(context, spec, images, x, y, size = 16) {
    const image = spec && images[spec.image];
    const rect = spec?.rect;
    if (!image?.naturalWidth || !Array.isArray(rect) || rect.length !== 4 ||
        !rect.every(Number.isSafeInteger)) return false;
    const [sx, sy, w, h] = rect;
    if (sx < 0 || sy < 0 || w <= 0 || h <= 0 ||
        sx + w > image.naturalWidth || sy + h > image.naturalHeight) return false;
    const scale = Math.min(size / w, size / h);
    const dw = Math.max(1, Math.floor(w * scale));
    const dh = Math.max(1, Math.floor(h * scale));
    context.save();
    context.imageSmoothingEnabled = false;
    context.drawImage(image, sx, sy, w, h, x + Math.floor((size - dw) / 2),
        y + Math.floor((size - dh) / 2), dw, dh);
    context.restore();
    return true;
}

export function drawInventory({context, box, text, rows, cursor, items, count, images}) {
    box(5, 15, 230, 140);
    text('INVENTORY', 10, 22);
    const capacity = 5;
    const start = Math.max(0, Math.min(cursor - capacity + 1, rows.length - capacity));
    rows.slice(start, start + capacity).forEach((id, index) => {
        const y = 36 + index * 20;
        const selected = start + index === cursor;
        const isMap = start + index === 0;
        const item = isMap ? null : items[id];
        text(selected ? '>' : ' ', 10, y + 5);
        if (!drawItemIcon(context, item?.sprite, images, 22, y)) {
            text(isMap ? 'M' : '-', 27, y + 5);
        }
        text(String(isMap ? 'World map' : item?.name || id).slice(0, 24), 43, y + 5);
        if (!isMap) {
            const quantity = 'x' + count(id);
            text(quantity, 230 - quantity.length * 6, y + 5);
        }
    });
    if (rows.length > capacity) text((cursor + 1) + '/' + rows.length, 190, 22);
    text('A use / B close', 10, 140);
}
