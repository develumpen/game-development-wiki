import {applyMapVersion} from '../engine/map-ecs.js';
import {createCartridgeStore,cartridgeKey} from '../engine/cartridge-store.js';
import {occupiedCells} from '../engine/collision-system.js';
import {activeEvents} from '../engine/interaction-systems.js';
import {decodeProject,encodeProject} from '../engine/project-ecs.js';
import {createEcsInspector} from '../engine/ecs-inspector.js';
import {drawHud, HUD_HEIGHT} from '../engine/hud-view.js';
import {drawDebugOverlay} from '../engine/debug-overlay.js';
import {Component} from '../engine/scene-ecs.js';
import {queueSceneSprites} from '../engine/scene-render-system.js';
import {drawInventory} from '../engine/inventory-view.js';
import {
    createChunkCache,
    boundedTileView,
    depthSort,
    tileBounds
}from'../engine/rendering.js?v=bounded-camera-2';
import {updateExploration} from '../engine/exploration-systems.js';
import'../engine/rpg.js?v=ecs-3';
import'../engine/save.js?v=ecs-3';
import {
    drawWorldMap,
    drawMinimap
}from'../engine/maps.js?v=world-map-2';
import {
    drawTerrain,
    blockedTile,
    loadTileImages
}from'../engine/world.js';
import {
    compileNativeProject
}from'../engine/project.js?v=ecs-project-2';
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
    const host = document.createElement('div');
    const select = document.createElement('select');
    const status = document.createElement('p');
    const label = document.createElement('label');
    label.textContent = 'Load cartridge: ';
    label.append(select);
    const reload = document.createElement('button');
    reload.type = 'button';
    reload.textContent = 'Reload cartridge';
    container.append(label,reload,status,host);
    const cartridges = createCartridgeStore();
    let sourceProject = defaultProject;
    let active;
    let cartridgeVersion = '';
    function restart() {
        active?.destroy();
        host.replaceChildren();
        active = mountProject(host,sourceProject,{onDebugApply:restart,cartridgeVersion});
    }
    function refresh() {
        const selected = select.value;
        select.replaceChildren(new Option('Willowbrook — original',''));
        try {
            for (const record of cartridges.list()) {
                select.add(new Option(record.title+' — '+record.version,JSON.stringify([record.id,record.version])));
            }
            if ([...select.options].some(option=>option.value===selected)) {
                select.value = selected;
            }
        } catch (error) {
            status.textContent = error.message;
        }
    }
    let loaded = '';
    let loadedSnapshot = null;
    function loadSelected() {
        try {
            const value = select.value;
            const project = value ? cartridges.loadNative(...JSON.parse(value)) : defaultProject;
            sourceProject = project;
            cartridgeVersion = value;
            restart();
            loaded = value;
            loadedSnapshot = value ? JSON.stringify(project) : null;
            status.textContent = 'Loaded '+project.scenario.title;
        } catch (error) {
            select.value = loaded;
            status.textContent = error.message;
        }
    }
    select.onchange = loadSelected;
    reload.onclick = () => {
        if (confirm('Restart the console with the selected cartridge? Unsaved gameplay will be lost.')) {
            loadSelected();
        }
    };
    const onStorage = event=>{
        if(event.key!==cartridgeKey&&event.key!==null)return;
        refresh();
        if (!loaded) return;
        try {
            const current = cartridges.loadNative(...JSON.parse(loaded));
            if (JSON.stringify(current) !== loadedSnapshot) {
                status.textContent = 'Cartridge updated. Reload to apply saved edits.';
            }
        } catch (error) {
            status.textContent = 'Loaded cartridge is no longer available in storage. Current game retained.';
        }
    };
    window.addEventListener('storage',onStorage);
    select.addEventListener('focus',refresh);
    refresh();
    restart();
    return {
        stop() {
            window.removeEventListener('storage',onStorage);
            active?.destroy();
        }
    };
}
export function mountProject(container, original, options = {}) {
    const native = original.version === 2 ? original : encodeProject(original);
    original = decodeProject(native);
    const debugMaps = Object.fromEntries(Object.entries(original.world.maps).map(([id, map]) => [id, {
        name: map.name,
        format: 'willowbrook-map-v1',
        data: map,
        validate(data) {
            compileNativeProject(applyMapVersion(native,id,data));
            return true;
        },
    }]));
    const debugSession = ConsoleWrapper.resolveMaps(original.id, debugMaps);
    let project = structuredClone(original);
    let selectedNative = native;
    let definition;
    try {
        for (const id of Object.keys(debugSession.versions ?? {})) {
            selectedNative = applyMapVersion(selectedNative,id,debugSession.maps[id]);
        }
        project = decodeProject(selectedNative);
        definition = compileNativeProject(selectedNative);
    } catch (error) {
        selectedNative = native;
        project = structuredClone(original);
        definition = compileNativeProject(selectedNative);
        debugSession.maps = structuredClone(original.world.maps);
        debugSession.versions = {};
        debugSession.warnings.push('Combined map versions are invalid; using original maps.');
    }
    const presentation = project.presentation;
    const tileImages = loadTileImages(definition.tileset, import.meta.url);
    const records = selectedNative.entities;
    const game = new TileRPG(definition,records);
    const saveId = options.cartridgeVersion ? 'cartridge:'+options.cartridgeVersion : project.id === 'willowbrook' ? 'willowbrook' : 'project-' + project.id;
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
    let menu = 'title', menuCursor = 0, menuNote = '', slots = store.list(game), confirmAction = null, slotMenuBack = null;
    let context, art, input, frame, previousFrameTime = 0, walkTime = 0, toolPose = null, battlePose = null;
    const terrainCache = createChunkCache();
    const metrics = document.createElement('pre');
    metrics.hidden = true;
    container.append(metrics);
    const ecsInspector = createEcsInspector(container);
    let debugOptions;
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
        slots = store.list(game);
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
        if (menu === 'saveSlots' || menu === 'loadSlots') return slots.map(entry => 'Slot ' + entry.slot);
        if (menu === 'title') return slots.some(entry => entry.status === 'ready') ? ['Continue', 'New game']: ['New game'];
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
        if (action === 'Continue' || action === 'Load game' || action === 'Save game') {
            slotMenuBack = menu;
            slots = store.list(game);
            menu = action === 'Save game' ? 'saveSlots' : 'loadSlots';
            menuCursor = 0;
            menuNote = '';
            return;
        }
        if (menu === 'saveSlots' || menu === 'loadSlots') {
            selectSaveSlot(slots[menuCursor]);
        }
    }
    function selectSaveSlot(entry) {
        const saving = menu === 'saveSlots';
        if (!saving && entry.status !== 'ready') {
            menuNote = entry.status === 'empty' ? 'No saved game.' : entry.message;
            return;
        }
        const run = () => {
            const result = saving ? store.save(game, entry.slot) : store.load(game, entry.slot);
            slots = store.list(game);
            if (result.status !== 'ready') {
                menuNote = result.message || 'Save unavailable.';
                return;
            }
            if (saving) {
                menuNote = 'Saved to slot ' + entry.slot + '.';
            } else {
                menu = null;
                walkTime = 0;
                toolPose = null;
                battlePose = null;
                mapOpen = false;
            }
        };
        if ((saving && entry.status !== 'empty') || (!saving && slotMenuBack !== 'title' && game.mode === 'world')) {
            confirmAction = {kind:saving?'save':'load',run,back:menu,cursor:menuCursor};
            menu = 'confirm';
            menuCursor = 0;
            menuNote = '';
        } else {
            run();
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
                    menuCursor = confirmAction.cursor;
                    confirmAction = null;
                } else if (menu === 'saveSlots' || menu === 'loadSlots') {
                    menu = slotMenuBack;
                    menuCursor = 0;
                    menuNote = '';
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
                menuCursor = pending.cursor;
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
        if (a === 'a' && game.mode === 'world' && game.nearbyEntity() === null) {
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
        if (menu === 'saveSlots' || menu === 'loadSlots') {
            text(menu === 'saveSlots' ? 'SAVE GAME' : 'LOAD GAME', 10, 22);
            slots.forEach((entry,i)=>{
                const y=38+i*25;
                text((i===menuCursor?'> ':'  ')+'SLOT '+entry.slot,10,y);
                const state=entry.snapshot?.state;
                const detail=entry.status==='ready'
                    ? definition.maps[state.map].name+' HP '+state.hp+'/'+state.maxHp
                    : entry.status==='empty'?'Empty':'Unavailable';
                text(detail,24,y+10);
            });
        } else {
            text(menu === 'title' ? definition.title : menu === 'confirm' ?
                (confirmAction.kind === 'save' ? 'OVERWRITE SAVE?' : 'LOAD SAVED GAME?') :
                menu === 'ending' ? 'GAME OVER' : 'PAUSED',10,22);
            if(menu==='confirm')text(confirmAction.kind==='save'?'Replace selected save?':'Unsaved progress will be lost.',10,35);
            else text(slots.filter(entry=>entry.status==='ready').length+' / 3 SAVED GAMES',10,35);
            menuOptions().forEach((option,i)=>text((i===menuCursor?'> ':'  ')+option,10,58+i*13));
        }
        if(menuNote)wrap(menuNote,35).forEach((line,i)=>text(line,10,115+i*8));
        text(menu==='title'?'A CONFIRM':'A CONFIRM  B BACK',10,142);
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
        drawHud(art, {width: SCREEN_WIDTH, location: m.name, hp: s.hp, maxHp: s.maxHp});
        const worldTop = HUD_HEIGHT;
        const view = boundedTileView(s, TILE_SIZE, SCREEN_WIDTH, SCREEN_HEIGHT - worldTop, m.tiles[0].length, m.tiles.length);
        const cameraX = view.x;
        const cameraY = view.y;
        const queue = [];
        context.save();
        context.beginPath();
        context.rect(0, worldTop, view.w, view.h);
        context.clip();
        const stats = terrainCache.draw(context, m, TILE_SIZE, view, worldTop, (target, v) => drawTerrain(target, m, definition.tileset, tileImages, v.x, v.y, 0, {
            objects: false,
            foreground: false
        }, v));
        drawTerrain(context, m, definition.tileset, tileImages, cameraX, cameraY, worldTop, {
            background: false,
            foreground: false
        }, view, queue);
        const direction = heroDirection(), watering = game.mode === 'world' && toolPose && previousFrameTime - toolPose.start < 400;
        const walking = walkTime > 0 && presentation.animations?.[direction + 'Walk'];
        const heroId = watering ? toolPose.id: walking ? direction + 'Walk': direction;
        const scene = game.world;
        scene.set(game.playerEntity,Component.sprite,{id:heroId});
        scene.set(game.playerEntity,Component.player,{});
        const active = new Set(activeEvents(game.world,game.playerEntity));
        active.add(game.playerEntity);
        const visibleEntities = queueSceneSprites(scene, {
            queue, view, tileSize: TILE_SIZE, animations: presentation.animations,
            include:id=>active.has(id),
            draw({sprite,x:worldX,y:worldY,player}) {
                const x=worldX-cameraX, y=worldY+worldTop-cameraY;
                if(sprite==='door') {
                    context.fillStyle='#f4d58b';
                    context.fillRect(x-4,y-8,8,2);
                    context.fillRect(x-2,y-6,4,2);
                    context.fillRect(x-1,y-4,2,2);
                    return;
                }
                const seconds=player && watering ? (previousFrameTime-toolPose.start)/1000 :
                    player && walking ? walkTime : previousFrameTime/1000;
                at(sprite,x,y,1,seconds);
            }
        });
        for (const item of depthSort(queue)) item.draw();
        drawTerrain(context, m, definition.tileset, tileImages, cameraX, cameraY, worldTop, {
            background: false,
            objects: false
        }, view);
        drawDebugOverlay(context,{map:m,tileset:definition.tileset,view,top:worldTop,
            grid:debugOptions.isEnabled('grid'),collision:debugOptions.isEnabled('collision'),
            occupied:debugOptions.isEnabled('collision') ? occupiedCells(scene,active) : undefined});
        ecsInspector.update(game.world,debugOptions.isEnabled('ecs'),previousFrameTime);
        metrics.hidden=!debugOptions.isEnabled('metrics');
        if(!metrics.hidden){
            const b=tileBounds(view,TILE_SIZE,m.tiles[0].length,m.tiles.length);
            metrics.textContent='FPS: '+Math.round(fps)+' | Visible tiles: '+(b.x1-b.x0)*(b.y1-b.y0)+
                ' | Entities: '+visibleEntities+'/'+active.size+' | Chunk draws: '+stats.draws;
        }
        context.restore();
        if (game.mode === 'world' && !menu) drawMinimap(game, art, SCREEN_WIDTH, HUD_HEIGHT + 5);
        const attacking = battlePose && battlePose.enemy === game.enemyId && previousFrameTime - battlePose.start < 400;
        if (game.mode === 'combat' || (game.mode === 'dialog' && attacking && game.enemy?.hp <= 0)) {
            art.rect(0, HUD_HEIGHT, SCREEN_WIDTH, SCREEN_HEIGHT - HUD_HEIGHT, 1);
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
            drawInventory({
                context, box, text, rows: bagRows(), cursor: bagCursor,
                items: definition.items, count: id => game.count(id), images: tileImages
            });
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
            updateExploration(game, directionX, directionY, deltaTime);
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
        debugOptions:{grid:{label:'Show grid'},collision:{label:'Show collision tiles'},metrics:{label:'Rendering diagnostics'},ecs:{label:'ECS inspector'}},
        title: definition.title,
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        displayWidth: 544,
        start({
            canvas,
            input: i,
            debugOptions: settings
        }) {
            context = canvas.getContext('2d');
            context.imageSmoothingEnabled = false;
            input = i;
            debugOptions = settings;
            art = createArt(context, presentation);
            frame = requestAnimationFrame(loop);
        },
        onButtonDown(a) {
            handleButton(a);
        },
        stop() {
            cancelAnimationFrame(frame);
            terrainCache.clear();
            metrics.remove();
            ecsInspector.destroy();
        }
    }, {
        container,
        debugSession,
        onDebugApply: options.onDebugApply,
    });
}
