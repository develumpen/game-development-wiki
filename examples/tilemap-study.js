import { blockedTile, drawTerrain, loadTileImages } from '../games/engine/world.js';
import { encodeProject } from '../games/engine/project-ecs.js';
import { encodeMapVersion, applyMapVersion } from '../games/engine/map-ecs.js';
import { compileNativeProject } from '../games/engine/project.js';
import { depthSort } from '../games/engine/rendering.js';
import { drawAnimatedSprite } from '../games/engine/animation.js';
import { createStudyProject, studies, mapFormat, studyHasActor } from './study-maps.js';

const projectURL = new URL('../games/willowbrook/project.json', import.meta.url);
let resources;

async function loadResources() {
    const response = await fetch(projectURL, { cache: 'no-cache' });
    if (!response.ok) {
        throw Error('Cannot load Willowbrook assets.');
    }
    const project = await response.json();
    const images = loadTileImages(project.tilesets, projectURL);
    await Promise.all(Object.values(images).map(image => image.decode()));
    return { project, images };
}

export function studyDescriptor(project) {
    const native = project.version === 2 ? project : encodeProject(project);
    const original = native.world.maps.main;
    return {
        name: original.name,
        format: mapFormat,
        data: encodeMapVersion(native,'main'),
        editable: true,
        validate(candidate) {
            const map = candidate?.version === 2 ? candidate.map : candidate;
            const entities = candidate?.version === 2 ? candidate.entities : candidate?.events;
            if (!map || !Array.isArray(map.tiles) ||
                map.tiles.length !== original.tiles.length ||
                map.tiles.some(row => typeof row !== 'string' || row.length !== original.tiles[0].length) ||
                !Array.isArray(entities) || entities.length !== 0) {
                return false;
            }
            compileNativeProject(applyMapVersion(native,'main',candidate));
            return true;
        },
    };
}

export function canOccupy(map, tileset, x, y, radius = 4) {
    const size = tileset.tileSize;
    for (const ox of [-radius, radius]) {
        for (const oy of [-radius, radius]) {
            if (blockedTile(map, tileset, Math.floor((x + ox) / size), Math.floor((y + oy) / size))) {
                return false;
            }
        }
    }
    return true;
}

export function cameraPosition(map, size, width, height, x, y) {
    return {
        x: Math.round(Math.max(0, Math.min(map.tiles[0].length * size - width, x))),
        y: Math.round(Math.max(0, Math.min(map.tiles.length * size - height, y))),
    };
}

export function paintScene(context, map, tileset, images, view, actor) {
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, view.w, view.h);
    drawTerrain(context, map, tileset, images, view.x, view.y, 0, {
        objects: false,
        foreground: false,
    }, view);
    // Props and the player share ground-contact depth.
    const queue = [];
    drawTerrain(context, map, tileset, images, view.x, view.y, 0, {
        background: false,
        foreground: false,
    }, view, queue);
    if (actor) {
        queue.push(actor);
    }
    for (const item of depthSort(queue)) {
        item.draw();
    }
    drawTerrain(context, map, tileset, images, view.x, view.y, 0, {
        background: false,
        objects: false,
    }, view);
}

function createStudyGame(id, project, images, status) {
    const study = studies[id];
    const tileset = project.tilesets;
    const size = tileset.tileSize;
    const { width, height, mode } = study;
    const actorVisible = studyHasActor(study);
    const spawn = { x: (study.spawn[0] + 0.5) * size, y: (study.spawn[1] + 0.5) * size };
    let map, context, frame;
    let hero = { ...spawn };
    let direction = 'hero';
    let camera = { x: 0, y: 0 };
    let previous = 0;
    let walkTime = 0;
    let moving = false;
    let paused = false;
    let collisionOverlay = false;
    let grid = false;
    let lastButton = 'none';
    let cachedView = null;
    let builds = 0;
    let hits = 0;
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const surfaceContext = surface.getContext('2d');

    function update(input, dt) {
        moving = false;
        if (paused) {
            return;
        }
        let dx = Number(input.isDown('right')) - Number(input.isDown('left'));
        let dy = Number(input.isDown('down')) - Number(input.isDown('up'));
        const length = Math.hypot(dx, dy);
        if (!length) {
            return;
        }
        dx /= length;
        dy /= length;
        if (actorVisible) {
            direction = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') :
                (dy < 0 ? 'back' : 'hero');
            const distance = 64 * dt;
            const nextX = Math.max(4, Math.min(map.tiles[0].length * size - 4, hero.x + dx * distance));
            const nextY = Math.max(4, Math.min(map.tiles.length * size - 4, hero.y + dy * distance));
            const oldX = hero.x;
            const oldY = hero.y;
            // The depth study intentionally permits walking behind props.
            if (mode === 'depth' || canOccupy(map, tileset, nextX, hero.y)) {
                hero.x = nextX;
            }
            if (mode === 'depth' || canOccupy(map, tileset, hero.x, nextY)) {
                hero.y = nextY;
            }
            moving = hero.x !== oldX || hero.y !== oldY;
            walkTime = moving ? walkTime + dt : 0;
        } else if (mode === 'scroll' || mode === 'cache') {
            camera.x += dx * 96 * dt;
            camera.y += dy * 96 * dt;
            camera.x = Math.max(0, Math.min(map.tiles[0].length * size - width, camera.x));
            camera.y = Math.max(0, Math.min(map.tiles.length * size - height, camera.y));
        }
    }

    function render(seconds) {
        const targetX = mode === 'collision' ? hero.x - width / 2 : camera.x;
        const targetY = mode === 'collision' ? hero.y - height / 2 : camera.y;
        const view = { ...cameraPosition(map, size, width, height, targetX, targetY), w: width, h: height };
        let actor = null;
        if (actorVisible) {
            const x = Math.round(hero.x);
            const y = Math.round(hero.y + size / 2);
            const clipId = direction + (moving ? 'Walk' : '');
            actor = {
                depth: y,
                draw() {
                    drawAnimatedSprite(context, project.presentation.animations[clipId], images,
                        x - view.x, y - view.y, moving ? walkTime : seconds);
                },
            };
        }
        if (mode === 'cache') {
            const key = view.x + ',' + view.y;
            if (cachedView !== key) {
                paintScene(surfaceContext, map, tileset, images, view, null);
                cachedView = key;
                builds++;
            } else {
                hits++;
            }
            context.clearRect(0, 0, width, height);
            context.drawImage(surface, 0, 0);
            status.textContent = 'Viewport cache builds: ' + builds + ' · reuses: ' + hits;
        } else {
            paintScene(context, map, tileset, images, view, actor);
        }
        if (grid || collisionOverlay) {
            for (let y = Math.floor(view.y / size); y < Math.min(map.tiles.length, Math.ceil((view.y + height) / size)); y++) {
                for (let x = Math.floor(view.x / size); x < Math.min(map.tiles[0].length, Math.ceil((view.x + width) / size)); x++) {
                    const sx = x * size - view.x;
                    const sy = y * size - view.y;
                    if (collisionOverlay && blockedTile(map, tileset, x, y)) {
                        context.fillStyle = '#ef444455';
                        context.fillRect(sx, sy, size, size);
                        context.strokeStyle = '#ff7777';
                        context.strokeRect(sx + 0.5, sy + 0.5, size - 1, size - 1);
                    }
                    if (grid) {
                        context.strokeStyle = '#ffffff50';
                        context.strokeRect(sx + 0.5, sy + 0.5, size, size);
                    }
                }
            }
        }
        if (mode === 'input') {
            status.textContent = (paused ? 'Paused' : 'Running') + ' · Last button: ' + lastButton;
        }
    }

    return {
        id,
        title: study.name,
        width,
        height,
        displayWidth: 512,
        debugMaps: { main: studyDescriptor(project) },
        start({ canvas, input, debug }) {
            const selected = debug.maps.main;
            map = selected.version === 2 ? selected.map : selected;
            context = canvas.getContext('2d');
            context.imageSmoothingEnabled = false;
            const loop = now => {
                const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
                previous = now;
                update(input, dt);
                render(now / 1000);
                frame = requestAnimationFrame(loop);
            };
            frame = requestAnimationFrame(loop);
        },
        onButtonDown(button) {
            lastButton = button;
            if (button === 'a') {
                collisionOverlay = !collisionOverlay;
            } else if (button === 'b') {
                hero = { ...spawn };
                camera = { x: 0, y: 0 };
            } else if (button === 'select') {
                grid = !grid;
            } else if (button === 'start') {
                paused = !paused;
            }
        },
        stop() {
            cancelAnimationFrame(frame);
        },
    };
}

export async function mountStudy(container, id) {
    resources ??= loadResources();
    let loaded;
    try {
        loaded = await resources;
    } catch (error) {
        resources = null;
        container.textContent = error.message;
        return;
    }
    const project = encodeProject(createStudyProject(loaded.project, id));
    compileNativeProject(project);
    const status = document.createElement('p');
    const host = document.createElement('div');
    container.append(host, status);
    let active;
    function restart() {
        active?.destroy();
        status.textContent = '';
        active = ConsoleWrapper.mount(createStudyGame(id, project, loaded.images, status), {
            container: host,
            onDebugApply: restart,
        });
    }
    restart();
    return {
        stop() {
            active?.destroy();
            host.remove();
            status.remove();
        },
    };
}
