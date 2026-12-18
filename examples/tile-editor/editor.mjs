import {Store, initialState, reducer, atlasContains, inBounds} from "./store.mjs";

function drawGrid(context, width, height, size) {
    context.strokeStyle = "rgba(0, 0, 0, 0.55)";
    context.beginPath();
    for (let x = 0; x < width; x += size) {
        context.moveTo(x + 0.5, 0);
        context.lineTo(x + 0.5, height);
    }
    for (let y = 0; y < height; y += size) {
        context.moveTo(0, y + 0.5);
        context.lineTo(width, y + 0.5);
    }
    context.stroke();
}

function drawTile(context, image, tile, size, x, y) {
    context.drawImage(image, tile.x * size, tile.y * size, size, size,
        x * size, y * size, size, size);
}

class CanvasComponent extends HTMLElement {
    constructor() {
        super();
        const root = this.attachShadow({mode: "open"});
        const style = document.createElement("style");
        style.textContent = "canvas{display:block;image-rendering:pixelated;background:#eee;max-width:none} :host{display:block;overflow:auto;max-width:100%;max-height:420px}";
        this.canvas = document.createElement("canvas");
        this.context = this.canvas.getContext("2d");
        root.append(style, this.canvas);
    }

    configure(store, resources) {
        this.unsubscribe?.();
        this.store = store;
        this.resources = resources;
        if (this.isConnected) {
            this.connectedCallback();
        }
    }

    connectedCallback() {
        if (!this.store || this.unsubscribe) {
            return;
        }
        this.unsubscribe = this.store.subscribe(() => this.invalidate());
        this.invalidate();
    }

    disconnectedCallback() {
        this.unsubscribe?.();
        this.unsubscribe = null;
        cancelAnimationFrame(this.frame);
        this.frame = null;
    }

    invalidate() {
        if (!this.isConnected || this.frame != null) {
            return;
        }
        this.frame = requestAnimationFrame(() => {
            this.frame = null;
            this.render(this.store.getState(), this.resources.image);
        });
    }

    prepare(width, height) {
        if (this.canvas.width !== width) {
            this.canvas.width = width;
        }
        if (this.canvas.height !== height) {
            this.canvas.height = height;
        }
        this.context.imageSmoothingEnabled = false;
        this.context.clearRect(0, 0, width, height);
    }

    point(event) {
        const rect = this.canvas.getBoundingClientRect();
        const size = this.store.getState().tileSize;
        return {
            x: Math.floor((event.clientX - rect.left) * this.canvas.width / rect.width / size),
            y: Math.floor((event.clientY - rect.top) * this.canvas.height / rect.height / size)
        };
    }
}

class SelectedTileComponent extends CanvasComponent {
    render(state, image) {
        const size = state.tileSize;
        this.prepare(size, size);
        this.canvas.style.width = (size * 2) + "px";
        this.canvas.style.height = (size * 2) + "px";
        if (image && state.selectedTile) {
            drawTile(this.context, image, state.selectedTile, size, 0, 0);
        }
    }
}

class TileSelectorComponent extends CanvasComponent {
    constructor() {
        super();
        this.canvas.addEventListener("pointermove", event => {
            if (!this.store || event.pointerType === "touch") {
                return;
            }
            const point = this.point(event);
            if (point.x !== this.hover?.x || point.y !== this.hover?.y) {
                this.hover = point;
                this.invalidate();
            }
        });
        this.canvas.addEventListener("pointerleave", () => {
            this.hover = null;
            this.invalidate();
        });
        this.canvas.addEventListener("click", event => {
            if (this.store) {
                this.store.dispatch({type: "SET_SELECTED_TILE", ...this.point(event)});
            }
        });
    }

    render(state, image) {
        const {atlasWidth, atlasHeight, tileSize, selectedTile} = state;
        this.prepare(atlasWidth || 1, atlasHeight || 1);
        if (!image || !atlasWidth) {
            return;
        }
        this.context.drawImage(image, 0, 0);
        drawGrid(this.context, atlasWidth, atlasHeight, tileSize);
        for (const [tile, color] of [[this.hover, "#00ff0066"], [selectedTile, "#ffff0088"]]) {
            if (tile && atlasContains(state, tile.x, tile.y)) {
                this.context.fillStyle = color;
                this.context.fillRect(tile.x * tileSize, tile.y * tileSize, tileSize, tileSize);
            }
        }
    }
}

class MapComponent extends CanvasComponent {
    constructor() {
        super();
        this.canvas.addEventListener("click", event => {
            if (this.store) {
                this.store.dispatch({type: "PAINT_TILE", ...this.point(event)});
            }
        });
    }

    render(state, image) {
        const {mapCols, mapRows, tileSize, mapTiles} = state;
        const width = mapCols * tileSize;
        const height = mapRows * tileSize;
        this.prepare(width, height);
        if (image) {
            mapTiles.forEach((tile, index) => {
                if (tile) {
                    drawTile(this.context, image, tile, tileSize,
                        index % mapCols, Math.floor(index / mapCols));
                }
            });
        }
        drawGrid(this.context, width, height, tileSize);
    }
}

for (const [name, component] of [
    ["selected-tile", SelectedTileComponent],
    ["tile-selector", TileSelectorComponent],
    ["game-map", MapComponent]
]) {
    if (!customElements.get(name)) {
        customElements.define(name, component);
    }
}

export function mount(container) {
    const source = new URL("../assets/tiles.png", import.meta.url).href;
    const store = new Store(initialState(source), reducer);
    const resources = {image: null};
    container.innerHTML = `
        <style>
            .te-layout{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:16px}
            .te-panel{min-width:0;padding:12px;border:1px solid #888;border-radius:6px}
            .te-panel h3{margin:8px 0}
            .te-panel input{max-width:100%;box-sizing:border-box}
            @media(max-width:700px){.te-layout{grid-template-columns:minmax(0,1fr)}}
        </style>
        <div class="te-layout">
            <div class="te-panel">
                <label>Tile size <input type="number" min="1" max="128" step="1" value="32"></label>
                <h3>Selected tile</h3>
                <selected-tile></selected-tile>
                <h3>Tileset</h3>
                <tile-selector></tile-selector>
            </div>
            <div class="te-panel">
                <h3>Map (20 × 10)</h3>
                <game-map></game-map>
            </div>
        </div>
        <p role="status">Loading tileset…</p>`;
    const views = container.querySelectorAll("selected-tile,tile-selector,game-map");
    for (const view of views) {
        view.configure(store, resources);
    }
    const input = container.querySelector("input");
    const status = container.querySelector("[role=status]");
    input.addEventListener("change", () => {
        const state = store.getState();
        if (input.validity.valid && input.value !== "" &&
            Number(input.value) !== state.tileSize) {
            const hasTiles = state.mapTiles.some(Boolean);
            if (!hasTiles || confirm("Changing tile size clears the map. Continue?")) {
                store.dispatch({type: "SET_TILE_SIZE", size: input.value});
            }
        }
        input.value = store.getState().tileSize;
    });

    let requestedSource;
    function synchronize(state) {
        if (requestedSource !== state.selectedTileset) {
            requestedSource = state.selectedTileset;
            const loadingSource = requestedSource;
            resources.image = null;
            status.textContent = "Loading tileset…";
            const image = new Image();
            image.onload = () => {
                if (store.getState().selectedTileset !== loadingSource) {
                    return;
                }
                if (image.naturalWidth > 2048 || image.naturalHeight > 2048) {
                    status.textContent = "Tileset exceeds the supported dimensions.";
                    return;
                }
                resources.image = image;
                store.dispatch({type: "ATLAS_READY", source: loadingSource,
                    width: image.naturalWidth, height: image.naturalHeight});
            };
            image.onerror = () => {
                if (store.getState().selectedTileset === loadingSource) {
                    status.textContent = "Unable to load tileset.";
                }
            };
            image.src = loadingSource;
        } else if (resources.image) {
            const tile = state.selectedTile;
            status.textContent = tile ? "Selected tile: " + tile.x + ", " + tile.y :
                "Select a tile, then tap a map cell.";
        }
    }
    store.subscribe(synchronize);
    synchronize(store.getState());
}
