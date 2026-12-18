import {
    createChunkCache,
    intersects,
    spriteBounds,
    depthSort,
    tileBounds
}from'../engine/rendering.js';
import {
    wanderEvents
}from'../engine/wander.js';
import'../engine/rpg.js';
import'../engine/save.js';
import {
    drawWorldMap,
    drawMinimap
}from'../engine/maps.js';
import {
    drawTerrain,
    blockedTile,
    loadTileImages
}from'../engine/world.js';
import {
    compileProject,
    readProject
}from'../engine/project.js';
const response = await fetch(new URL('./project.json', import.meta.url), {
    cache: 'no-cache'
});
if (!response.ok) throw Error('Cannot load project');
const defaultProject = await response.json();
import {
    drawAnimatedSprite
}from'../engine/animation.js';
import {
    createArt
}from'./assets.js';
export function mount(container) {
    const host = document.createElement('div'), file = document.createElement('input'), status = document.createElement('p');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.setAttribute('aria-label', 'Import game project');
    container.append('Import game project: ', file, status, host);
    let sourceProject = defaultProject;
    let active;
    function restart() {
        active?.destroy();
        host.replaceChildren();
        active = mountProject(host, sourceProject, { onDebugApply: restart });
    }
    restart();
    file.onchange = async () => {
        try {
            sourceProject = await readProject(file.files[0]);
            restart();
            status.textContent = 'Loaded ' + sourceProject.scenario.title;
        } catch (e) {
            status.textContent = e.message;
        }
    };
    return {
        stop() {
            active?.destroy();
        }
    };
}
export function mountProject(container, original, options = {}) {
    const debugMaps = Object.fromEntries(Object.entries(original.world.maps).map(([id, map]) => [id, {
        name: map.name,
        format: 'willowbrook-map-v1',
        data: map,
        validate(data) {
            const candidate = structuredClone(original);
            candidate.world.maps[id] = data;
            compileProject(candidate);
            return true;
        },
    }]));
    const debugSession = ConsoleWrapper.resolveMaps(original.id, debugMaps);
    let project = structuredClone(original);
    project.world.maps = debugSession.maps;
    let definition;
    try {
        definition = compileProject(project);
    } catch (error) {
        project = structuredClone(original);
        definition = compileProject(project);
        debugSession.maps = structuredClone(original.world.maps);
        debugSession.versions = {};
        debugSession.warnings.push('Combined map versions are invalid; using original maps.');
    }
    const presentation = project.presentation;
    const tileImages = loadTileImages(definition.tileset, import.meta.url);
    const game = new TileRPG(definition);
    const saveId = project.id === 'willowbrook' ? 'willowbrook' : 'project-' + project.id;
    // Experimental runs never read or overwrite normal story saves.
    const temporary = new Map();
    const debugStorage = {
        getItem(key) {
            return temporary.get(key) ?? null;
        },
        setItem(key, value) {
            temporary.set(key, value);
        },
    };
    const store = debugSession.enabled ?
        new RPGSaveStore(saveId + '-debug', () => debugStorage) :
        new RPGSaveStore(saveId);
    let mapOpen = false, bagCursor = 0;
    let journalPage = 'home', journalCursor = 0, journalQuest = null, journalReplay = null, journalLine = 0;
    let menu = 'title', menuCursor = 0, menuNote = '', slot = store.read(game), confirmAction = null;
    let context, art, input, frame, previousFrameTime = 0, walkTime = 0, toolPose = null, battlePose = null;
    const terrainCache = createChunkCache(), debug = document.createElement('details'), metrics = document.createElement('pre'), summary = document.createElement('summary');
    summary.textContent = 'Rendering diagnostics';
    const showCollision = document.createElement('input');
    showCollision.type = 'checkbox';
    const collisionLabel = document.createElement('label');
    collisionLabel.append(showCollision, ' Show collision footprints');
    debug.append(summary, collisionLabel, metrics);
    container.append(debug);
    let fps = 0;
    const SCREEN_WIDTH = 240, SCREEN_HEIGHT = 160, TILE_SIZE = definition.tileset.tileSize;
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function text(s, x, y, c = 0) {
        context.fillStyle = art.p[c];
        art.font(s, x, y, c);
    }
    function box(x, y, w, h) {
        art.rect(x, y, w, h, 0);
        art.rect(x + 1, y + 1, w - 2, h - 2, 12);
        art.rect(x + 3, y + 3, w - 6, h - 6, 3);
    }
    function wrap(s, n = 36) {
        const out = [];
        let line = '';
        for (const word of s.split(' ')) {
            if (line.length + word.length + 1 > n) {
                out.push(line);
                line = word;
            } else line += (line ? ' ': '') + word;
        }
        out.push(line);
        return out;
    }
    function openMenu(kind) {
        toolPose = null;
        battlePose = null;
        menu = kind;
        menuCursor = 0;
        menuNote = '';
        confirmAction = null;
        slot = store.read(game);
    }
    function intro() {
        menu = null;
        toolPose = null;
        battlePose = null;
        walkTime = 0;
        game.reset();
        game.say(presentation.intro.length ? presentation.intro: [definition.title]);
    }
    function menuOptions() {
        if (menu === 'confirm') return ['No', 'Yes'];
        if (menu === 'title') return slot.status === 'ready' ? ['Continue', 'New game']: ['New game'];
        if (menu === 'ending') return ['Load game', 'New game', 'Back'];
        return ['Resume', 'Save game', 'Load game', 'Journal'];
    }
    function menuAction(action) {
        if (action === 'Resume' || action === 'Back') {
            menu = null;
            return;
        }
        if (action === 'Journal') {
            menu = null;
            openJournal();
            return;
        }
        if (action === 'New game') {
            intro();
            return;
        }
        if (action === 'Continue' || action === 'Load game') {
            const load = () => {
                const result = store.load(game);
                slot = result;
                if (result.status === 'ready') {
                    menu = null;
                    walkTime = 0;
                    toolPose = null;
                    battlePose = null;
                } else menuNote = result.status === 'empty' ? 'No saved game.': result.message;
            };
            if (action === 'Load game' && slot.status === 'ready' && game.mode === 'world') {
                confirmAction = {
                    kind: 'load',
                    run: load,
                    back: menu
                };
                menu = 'confirm';
                menuCursor = 0;
                menuNote = '';
            } else load();
            return;
        }
        if (action === 'Save game') {
            const save = () => {
                const result = store.save(game);
                slot = store.read(game);
                menuNote = result.status === 'ready' ? 'Game saved.': result.message;
            };
            if (slot.status !== 'empty') {
                confirmAction = {
                    kind: 'save',
                    run: save,
                    back: menu
                };
                menu = 'confirm';
                menuCursor = 0;
                menuNote = '';
            } else save();
        }
    }
    function openJournal() {
        game.button('select');
        journalPage = 'home';
        journalCursor = 0;
        journalQuest = null;
        journalReplay = null;
        journalLine = 0;
    }
    function journalRows() {
        if (journalPage === 'home') return ['Quests', 'Defeated enemies'];
        if (journalPage === 'quests') return Object.keys(definition.quests);
        if (journalPage === 'quest') {
            const q = game.questDetails(journalQuest);
            return ['Hint', ...q.conversations.map((_, i) => i)];
        }
        return [];
    }
    function journalBack() {
        if (journalPage === 'home') {
            game.button('b');
            return;
        }
        if (journalPage === 'quests' || journalPage === 'enemies') {
            journalCursor = journalPage === 'enemies' ? 1: 0;
            journalPage = 'home';
            return;
        }
        if (journalPage === 'quest') {
            journalPage = 'quests';
            journalCursor = Object.keys(definition.quests).indexOf(journalQuest);
            return;
        }
        journalPage = 'quest';
        journalCursor = 0;
    }
    function journalButton(a) {
        if (a === 'select') {
            game.button('select');
            return;
        }
        if (a === 'b') {
            journalBack();
            return;
        }
        if (journalPage === 'replay') {
            const n = journalReplay.lines.length;
            if (a === 'a' || a === 'right' || a === 'down') {
                if (journalLine + 1 < n) journalLine++;
                else journalBack();
            }
            if (a === 'left' || a === 'up') journalLine = Math.max(0, journalLine - 1);
            return;
        }
        if (journalPage === 'hint' || journalPage === 'enemies') {
            if (a === 'a') journalBack();
            return;
        }
        const rows = journalRows();
        if (a === 'up' || a === 'down') {
            journalCursor = (journalCursor + (a === 'up' ?  - 1: 1) + rows.length) % Math.max(rows.length, 1);
            return;
        }
        if (a !== 'a' || !rows.length) return;
        const selected = rows[journalCursor];
        if (journalPage === 'home') {
            journalPage = selected === 'Quests' ? 'quests': 'enemies';
            journalCursor = 0;
        } else if (journalPage === 'quests') {
            journalQuest = selected;
            journalPage = 'quest';
            journalCursor = 0;
        } else if (journalPage === 'quest') {
            if (selected === 'Hint') journalPage = 'hint';
            else {
                journalReplay = game.questDetails(journalQuest).conversations[selected];
                journalLine = 0;
                journalPage = 'replay';
            }
        }
    }
    function drawJournal() {
        box(5, 15, 230, 140);
        const q = journalQuest ? game.questDetails(journalQuest): null;
        const title = journalPage === 'enemies' ? 'DEFEATED ENEMIES': journalPage === 'quests' ? 'QUESTS': journalPage === 'quest' ? 'QUEST RECORD': journalPage === 'hint' ? 'QUEST HINT': journalPage === 'replay' ? 'CONVERSATION': 'JOURNAL';
        text(title, 10, 22);
        function line(s, x, y, c = 0) {
            text(String(s).slice(0, Math.floor((230 - x) / 6)), x, y, c);
        }
        function list(rows, y, step, max) {
            const start = Math.max(0, Math.min(journalCursor - Math.floor(max / 2), rows.length - max));
            rows.slice(start, start + max).forEach((row, i) => line((start + i === journalCursor ? '> ': '  ') + row, 10, y + i * step));
            if (start > 0 || start + max < rows.length) text((journalCursor + 1) + '/' + rows.length, 190, 22);
        }
        if (journalPage === 'home') list(journalRows(), 45, 18, 5);
        if (journalPage === 'quests') Object.keys(definition.quests).forEach((id, i) => {
            const r = game.questDetails(id);
            line((i === journalCursor ? '> ': '  ') + r.name, 10, 42 + i * 32);
            line(r.status, 22, 53 + i * 32);
        });
        if (journalPage === 'quest') {
            line(q.name, 10, 35);
            line(q.status, 10, 45);
            list(['Current hint', ...q.conversations.map(x => x.title)], 61, 12, 6);
            if (!q.conversations.length) text('No recorded conversations.', 10, 82);
        }
        if (journalPage === 'hint') {
            line(q.name, 10, 35);
            wrap(q.hint, 35).forEach((l, i) => text(l, 10, 52 + i * 10));
        }
        if (journalPage === 'replay') {
            line(journalReplay.title, 10, 35);
            line(definition.maps[journalReplay.map].name, 10, 45);
            wrap(journalReplay.lines[journalLine], 35).forEach((l, i) => text(l, 10, 65 + i * 10));
            text((journalLine + 1) + '/' + journalReplay.lines.length, 10, 125);
        }
        if (journalPage === 'enemies') {
            const records = game.enemyRecords(), total = records.reduce((n, e) => n + e.count, 0);
            text('TOTAL DEFEATED: ' + total, 10, 35);
            if (!records.length) text('No enemies defeated yet.', 10, 58);
            const start = Math.max(0, Math.min(journalCursor, records.length - 3));
            records.slice(start, start + 3).forEach((e, i) => {
                const y = 48 + i * 29;
                sprite(e.id, 10, y - 2);
                line(e.name + ' X' + e.count, 40, y);
                line('HP ' + e.hp + '  ATK ' + e.attack, 40, y + 11);
            });
        }
        text(journalPage === 'replay' ? 'A NEXT  LEFT PREV  B BACK': 'A SELECT  B BACK', 10, 142);
    }
    function bagRows() {
        return ['World map', ...game.options()];
    }
    function handleButton(a) {
        if (menu) {
            if (a === 'b' || a === 'start') {
                if (menu === 'confirm') {
                    menu = confirmAction.back;
                    confirmAction = null;
                    menuCursor = 0;
                } else if (menu !== 'title') menu = null;
                return;
            }
            const options = menuOptions();
            if (a === 'up' || a === 'down') {
                menuCursor = (menuCursor + (a === 'up' ?  - 1: 1) + options.length) % options.length;
                return;
            }
            if (a !== 'a') return;
            if (menu === 'confirm') {
                const pending = confirmAction, yes = menuCursor === 1;
                menu = pending.back;
                confirmAction = null;
                menuCursor = 0;
                if (yes) pending.run();
                return;
            }
            menuAction(options[menuCursor]);
            return;
        }
        if (mapOpen) {
            if (a === 'b' || a === 'a') mapOpen = false;
            return;
        }
        if (game.mode === 'bag') {
            const rows = bagRows();
            if (a === 'up' || a === 'down') {
                bagCursor = (bagCursor + (a === 'up' ?  - 1: 1) + rows.length) % rows.length;
                return;
            }
            if (a === 'a') {
                if (bagCursor === 0) mapOpen = true;
                else {
                    game.cursor = bagCursor - 1;
                    game.button('a');
                    bagCursor = Math.min(bagCursor, bagRows().length - 1);
                }
                return;
            }
            if (a === 'b') {
                game.button('b');
                return;
            }
            return;
        }
        if (game.mode === 'world' && a === 'b') {
            bagCursor = 0;
            game.button(a);
            return;
        }
        if (game.mode === 'journal') {
            if (journalPage === 'enemies' && (a === 'up' || a === 'down')) {
                journalCursor = clamp(journalCursor + (a === 'up' ?  - 1: 1), 0, Math.max(0, game.enemyRecords().length - 3));
                return;
            }
            journalButton(a);
            return;
        }
        if (a === 'select' && game.mode === 'world') {
            openJournal();
            return;
        }
        if (a === 'start' && (game.mode === 'world' || game.mode === 'end' || game.mode === 'defeat')) {
            openMenu(game.mode === 'world' ? 'pause': 'ending');
            return;
        }
        if (a === 'a' && game.mode === 'world' && !game.nearbyEvent()) {
            const id = heroDirection() + 'Water', s = game.state, x = Math.round(s.x) + game.facing[0], y = Math.round(s.y) + game.facing[1];
            if (presentation.animations?.[id] && game.map().tiles[y]?.[x] === 'F') {
                toolPose = {
                    id,
                    start: previousFrameTime
                };
                return;
            }
        }
        if (a === 'a' && game.mode === 'combat' && game.options()[game.cursor] === 'Attack' && presentation.animations?.rightAttack) battlePose = {
            start: previousFrameTime,
            enemy: game.enemyId
        };
        game.button(a);
    }
    function drawMenu() {
        box(5, 15, 230, 140);
        text(menu === 'title' ? definition.title: menu === 'confirm' ? (confirmAction.kind === 'save' ? 'OVERWRITE SAVE?': 'LOAD SAVED GAME?'): menu === 'ending' ? 'GAME OVER': 'PAUSED', 10, 22);
        if (menu === 'confirm') text(confirmAction.kind === 'save' ? 'Replace your previous save?': 'Unsaved progress will be lost.', 10, 35);
        else if (slot.status === 'ready') {
            text('SAVE: ' + definition.maps[slot.snapshot.state.map].name, 10, 35);
            text('HP ' + slot.snapshot.state.hp + '/' + slot.snapshot.state.maxHp, 10, 44);
        } else text(slot.status === 'empty' ? 'NO SAVED GAME': 'SAVE UNAVAILABLE', 10, 35);
        menuOptions().forEach((o, i) => text((i === menuCursor ? '> ': '  ') + o, 10, 58 + i * 13));
        if (menuNote) wrap(menuNote, 35).forEach((l, i) => text(l, 10, 115 + i * 8));
        text(menu === 'title' ? 'A CONFIRM': 'A CONFIRM  B BACK', 10, 142);
    }
    function heroDirection() {
        return game.facing[1] < 0 ? 'back': game.facing[1] > 0 ? 'hero': game.facing[0] < 0 ? 'left': 'right';
    }
    function sprite(id, x, y, scale = 1, seconds = previousFrameTime / 1000) {
        drawAnimatedSprite(context, presentation.animations?.[id], tileImages, x + 12 * scale, y + 24 * scale, seconds, scale);
    }
    function at(id, x, y, scale = 1, seconds = previousFrameTime / 1000) {
        drawAnimatedSprite(context, presentation.animations?.[id], tileImages, x, y, seconds, scale);
    }
    function render() {
        if (Object.values(tileImages).some(i => !i.complete || !i.naturalWidth)) {
            art.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0);
            text(Object.values(tileImages).every(i => i.complete) ? 'ASSET LOAD FAILED': 'LOADING ART', 12, 74, 3);
            return;
        }
        const s = game.state, m = game.map();
        art.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 3);
        text(m.name, 3, 2);
        text('HP ' + s.hp + '/' + s.maxHp, 180, 2);
        const cameraX = clamp(Math.round((s.x + .5) * TILE_SIZE - SCREEN_WIDTH / 2), 0, Math.max(0, m.tiles[0].length * TILE_SIZE - SCREEN_WIDTH));
        const cameraY = clamp(Math.round((s.y + .5) * TILE_SIZE - 65), 0, Math.max(0, m.tiles.length * TILE_SIZE - 130));
        context.save();
        context.beginPath();
        context.rect(0, 12, SCREEN_WIDTH, 130);
        context.clip();
        const view = {
            x: cameraX,
            y: cameraY,
            w: SCREEN_WIDTH,
            h: 130
        }, queue = [];
        const stats = terrainCache.draw(context, m, TILE_SIZE, view, 12, (target, v) => drawTerrain(target, m, definition.tileset, tileImages, v.x, v.y, 0, {
            objects: false,
            foreground: false
        }, v));
        drawTerrain(context, m, definition.tileset, tileImages, cameraX, cameraY, 12, {
            background: false,
            foreground: false
        }, view, queue);
        const direction = heroDirection(), watering = game.mode === 'world' && toolPose && previousFrameTime - toolPose.start < 400;
        const walking = walkTime > 0 && presentation.animations?.[direction + 'Walk'];
        const heroId = watering ? toolPose.id: walking ? direction + 'Walk': direction;
        const entities = [...game.events().map(e => ({
            ...e,
            ...game.motion.get(e)
        })), {
            x: s.x,
            y: s.y,
            sprite: heroId,
            player: true
        }];
        let visibleEntities = 0;
        for (const o of entities) {
            const worldX = Math.round((o.x + .5) * TILE_SIZE), worldY = Math.round((o.y + 1) * TILE_SIZE);
            if (!intersects(spriteBounds(presentation.animations?.[o.sprite], worldX, worldY), view)) continue;
            visibleEntities++;
            queue.push({
                depth: worldY,
                draw: () => {
                    const x = Math.round((o.x + .5) * TILE_SIZE - cameraX), y = Math.round((o.y + 1) * TILE_SIZE + 12 - cameraY);
                    if (o.sprite === 'door') {
                        context.fillStyle = '#f4d58b';
                        context.fillRect(x - 4, y - 8, 8, 2);
                        context.fillRect(x - 2, y - 6, 4, 2);
                        context.fillRect(x - 1, y - 4, 2, 2);
                        return;
                    }
                    at(o.sprite, x, y, 1, o.player ? (watering ? (previousFrameTime - toolPose.start) / 1000: walking ? walkTime: previousFrameTime / 1000): previousFrameTime / 1000);
                }
            });
        }
        for (const item of depthSort(queue)) item.draw();
        drawTerrain(context, m, definition.tileset, tileImages, cameraX, cameraY, 12, {
            background: false,
            objects: false
        }, view);
        if (debug.open) {
            const b = tileBounds(view, TILE_SIZE, m.tiles[0].length, m.tiles.length), n = (b.x1 - b.x0) * (b.y1 - b.y0);
            metrics.textContent = 'FPS (smoothed): ' + Math.round(fps) + '\nVisible tiles: ' + n + ' / ' + m.tiles.length * m.tiles[0].length + '\nEntities: ' + visibleEntities + ' / ' + entities.length + '\nChunk draws: ' + stats.draws + ' | hits: ' + stats.hits + ' | builds: ' + stats.misses + '\nPrefetched: ' + stats.prefetched + ' | cached: ' + stats.chunks;
            context.strokeStyle = '#ffcc00';
            context.lineWidth = 1;
            // Use the same collision query as movement, including layer overrides.
            if (showCollision.checked) {
                for (let row = b.y0; row < b.y1; row++) {
                    for (let column = b.x0; column < b.x1; column++) {
                        if (!blockedTile(m, definition.tileset, column, row)) {
                            continue;
                        }
                        context.strokeRect(
                            column * TILE_SIZE - cameraX + 0.5,
                            row * TILE_SIZE + 12 - cameraY + 0.5,
                            TILE_SIZE - 1,
                            TILE_SIZE - 1,
                        );
                    }
                }
            }
        }
        context.restore();
        if (game.mode === 'world' && !menu) drawMinimap(game, art, SCREEN_WIDTH);
        art.rect(0, 142, SCREEN_WIDTH, 18, 0);
        text(game.mode === 'world' && game.nearbyEvent() ? 'A INTERACT B BAG START MENU': 'A TALK B BAG START MENU', 3, 148, 3);
        const attacking = battlePose && battlePose.enemy === game.enemyId && previousFrameTime - battlePose.start < 400;
        if (game.mode === 'combat' || (game.mode === 'dialog' && attacking && game.enemy?.hp <= 0)) {
            art.rect(0, 12, SCREEN_WIDTH, 132, 1);
            for (let i = 0; i < 20; i++) art.rect(i * 12, 85 + (i % 3) * 2, 12, 2, 2);
            if (presentation.animations?.right) at(attacking ? 'rightAttack': 'right', 58, 86, 2, attacking ? (previousFrameTime - battlePose.start) / 1000: previousFrameTime / 1000);
            at(game.enemyId, 171, 86, 3);
            if (game.mode === 'combat') {
                box(2, 93, 236, 65);
                text(game.enemy.name + ' HP ' + game.enemy.hp, 7, 98);
                wrap(game.message, 36).forEach((l, i) => text(l, 7, 109 + i * 8));
                game.options().forEach((o, i) => text((game.cursor === i ? '> ': '  ') + o, 7 + i * 76, 130));
            }
        }
        if (game.mode === 'dialog') {
            box(2, 103, 236, 55);
            wrap(game.lines[0]).forEach((l, i) => text(l, 7, 110 + i * 10));
            text('A >', 214, 146);
        }
        if (game.mode === 'journal') drawJournal();
        if (game.mode === 'bag') {
            box(5, 15, 230, 140);
            text('INVENTORY', 10, 22);
            const rows = bagRows(), start = Math.max(0, bagCursor - 7);
            rows.slice(start, start + 8).forEach((o, i) => text((start + i === bagCursor ? '> ': '  ') + (o === 'World map' ? o: definition.items[o].name + ' x' + game.count(o)), 10, 40 + i * 12));
            text('A use / B close', 10, 140);
        }
        if (game.mode === 'choice') {
            box(5, 15, 230, 140);
            text('CHOOSE', 10, 22);
            game.options().forEach((o, i) => text((game.cursor === i ? '> ': '  ') + o, 10, 40 + i * 12));
        }
        if (mapOpen) drawWorldMap(game, art, box, text, SCREEN_WIDTH);
        if (game.mode === 'end' || game.mode === 'defeat') {
            box(5, 35, 230, 90);
            text(game.mode === 'end' ? presentation.ending: presentation.defeat, 14, 48);
            text(game.mode === 'end' ? presentation.endingText: presentation.defeatText, 14, 65);
            text('Start: load or new game', 14, 100);
        }
        if (menu) drawMenu();
    }
    function loop(t) {
        const deltaTime = previousFrameTime ? Math.min((t - previousFrameTime) / 1000, 0.05): 0;
        if (previousFrameTime && t > previousFrameTime) fps = fps ? fps * .9 + 1000 / (t - previousFrameTime) * .1: 1000 / (t - previousFrameTime);
        previousFrameTime = t;
        const directionX = Number(input.isDown('right')) - Number(input.isDown('left')), directionY = Number(input.isDown('down')) - Number(input.isDown('up'));
        const x = game.state.x, y = game.state.y, map = game.state.map;
        if (!menu) {
            game.updateMovement(directionX, directionY, deltaTime);
            if (game.mode === 'world') wanderEvents(game, deltaTime);
        }
        if (map === game.state.map && Math.hypot(x - game.state.x, y - game.state.y) > 0.001) {
            walkTime += deltaTime;
            toolPose = null;
        } else {
            walkTime = 0;
            if (map !== game.state.map) toolPose = null;
        }
        render();
        frame = requestAnimationFrame(loop);
    }
    return ConsoleWrapper.mount({
        id: original.id,
        debugMaps,
        title: definition.title,
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        displayWidth: 544,
        start({
            canvas,
            input: i
        }) {
            context = canvas.getContext('2d');
            context.imageSmoothingEnabled = false;
            input = i;
            art = createArt(context, presentation);
            frame = requestAnimationFrame(loop);
        },
        onButtonDown(a) {
            handleButton(a);
        },
        stop() {
            cancelAnimationFrame(frame);
            terrainCache.clear();
            debug.remove();
        }
    }, {
        container,
        debugSession,
        onDebugApply: options.onDebugApply,
    });
}
