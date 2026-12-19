/* Wiki console wrapper: native DOM controls, independent of the game loop. */
(function () {
    'use strict';
    const labels = { up: '↑', down: '↓', left: '←', right: '→',
        a: 'A', b: 'B', select: 'Select', start: 'Start' };
    const defaults = { ArrowUp: 'up', ArrowDown: 'down',
        ArrowLeft: 'left', ArrowRight: 'right', KeyX: 'a', KeyZ: 'b',
        ShiftLeft: 'select', ShiftRight: 'select', Enter: 'start' };

    const clone = value => JSON.parse(JSON.stringify(value));

    function createMapStore(provider = () => globalThis.localStorage) {
        function key(gameId) {
            if (!/^[a-z0-9_-]{1,64}$/.test(gameId || '')) {
                throw Error('A stable game ID is required.');
            }
            return 'game-development-wiki:map-versions:v1:' + gameId;
        }
        function read(gameId) {
            const raw = provider().getItem(key(gameId));
            if (raw === null) {
                return { schema: 1, enabled: false, records: [], selections: [] };
            }
            const state = JSON.parse(raw);
            if (state?.schema !== 1 || typeof state.enabled !== 'boolean' ||
                !Array.isArray(state.records) || !Array.isArray(state.selections) ||
                state.records.some(r => !r || typeof r.mapId !== 'string' ||
                    typeof r.version !== 'string' || typeof r.format !== 'string' || !Object.hasOwn(r, 'data')) ||
                state.selections.some(s => !s || typeof s.mapId !== 'string' || typeof s.version !== 'string')) {
                throw Error('Invalid map version storage.');
            }
            return state;
        }
        function write(gameId, state) {
            provider().setItem(key(gameId), JSON.stringify(state));
        }
        function find(state, mapId, version) {
            return state.records.find(r => r.mapId === mapId && r.version === version);
        }
        return Object.freeze({
            list(gameId, mapId) {
                return read(gameId).records.filter(r => r.mapId === mapId);
            },
            get(gameId, mapId, version) {
                return find(read(gameId), mapId, version) || null;
            },
            save(gameId, mapId, version, format, data, { replace = false } = {}) {
                version = version.trim();
                if (!version || version.length > 64 || !mapId || !format || data == null) {
                    throw Error('Enter a version name (1–64 characters) and valid map data.');
                }
                const state = read(gameId);
                const existing = find(state, mapId, version);
                if (existing && !replace) {
                    throw Error('Version already exists. Choose another name or Update.');
                }
                if (!existing && replace) {
                    throw Error('Version no longer exists.');
                }
                const record = { mapId, version, format, data: clone(data), updatedAt: Date.now() };
                if (existing) {
                    state.records[state.records.indexOf(existing)] = record;
                } else {
                    state.records.push(record);
                }
                write(gameId, state);
                return record;
            },
            remove(gameId, mapId, version) {
                const state = read(gameId);
                if (!find(state, mapId, version)) {
                    throw Error('Version no longer exists.');
                }
                state.records = state.records.filter(r => r.mapId !== mapId || r.version !== version);
                state.selections = state.selections.filter(s => s.mapId !== mapId || s.version !== version);
                write(gameId, state);
            },
            settings(gameId) {
                const { enabled, selections } = read(gameId);
                return { enabled, selections };
            },
            configure(gameId, enabled, selections) {
                const state = read(gameId);
                const chosen = [];
                for (const { mapId, version } of selections) {
                    if (!find(state, mapId, version) || chosen.some(s => s.mapId === mapId)) {
                        throw Error('Invalid or duplicate map selection: ' + mapId);
                    }
                    chosen.push({ mapId, version });
                }
                state.enabled = Boolean(enabled);
                state.selections = chosen;
                write(gameId, state);
            },
        });
    }

    function resetLocalData(storage = globalThis.localStorage) {
        const prefixes = ['game-development-wiki:rpg:', 'game-development-wiki:cartridges:', 'game-development-wiki:map-versions:'];
        const keys = Array.from({length:storage.length}, (_, index) => storage.key(index));
        for (const key of keys) {
            if (key && prefixes.some(prefix => key.startsWith(prefix))) {
                storage.removeItem(key);
            }
        }
    }

    const mapVersions = createMapStore();

    function resolveMaps(gameId, descriptors, store) {
        const result = { enabled: false, maps: Object.create(null), versions: Object.create(null), warnings: [] };
        for (const [id, descriptor] of Object.entries(descriptors)) {
            result.maps[id] = clone(descriptor.data);
        }
        try {
            const settings = store.settings(gameId);
            result.enabled = settings.enabled;
            if (!settings.enabled) {
                return result;
            }
            for (const { mapId, version } of settings.selections) {
                if (!Object.hasOwn(descriptors, mapId)) {
                    continue;
                }
                const descriptor = descriptors[mapId];
                try {
                    const record = store.get(gameId, mapId, version);
                    if (!record || record.format !== descriptor.format) {
                        throw Error('Missing or incompatible version.');
                    }
                    const data = clone(record.data);
                    if (descriptor.validate && descriptor.validate(data) === false) {
                        throw Error('Invalid map data.');
                    }
                    result.maps[mapId] = data;
                    result.versions[mapId] = version;
                } catch (error) {
                    result.warnings.push(mapId + ': ' + error.message + ' Using original.');
                }
            }
        } catch (error) {
            result.warnings.push('Map versions unavailable: ' + error.message);
        }
        return result;
    }

    function exampleMapDescriptor(map) {
        const field = Array.isArray(map.layers) ? 'layers' : 'tiles';
        const data = { [field]: clone(map[field]) };
        const layers = field === 'layers' ? data.layers : [data.tiles];
        return {
            name: 'Main map',
            format: 'mozilla-tiles-v1',
            data,
            editable: true,
            validate(candidate) {
                if (!candidate || Object.keys(candidate).length !== 1 || !Array.isArray(candidate[field])) {
                    return false;
                }
                const values = field === 'layers' ? candidate.layers : [candidate.tiles];
                return values.length === layers.length && values.every((layer, i) =>
                    Array.isArray(layer) && layer.length === layers[i].length &&
                    layer.every(tile => Number.isInteger(tile) && tile >= 0 && tile <= 5));
            },
        };
    }

    function addDebugSettings(container, gameId, descriptors, session, onApply, store) {
        const panel = document.createElement('details');
        panel.className = 'cw-debug-settings';
        function make(tag, parent, text) {
            const node = document.createElement(tag);
            if (text !== undefined) {
                node.textContent = text;
            }
            parent.append(node);
            return node;
        }
        make('summary', panel, 'Console settings · ' + gameId + (session.enabled ? ' (debug on)' : ''));
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        const message = text => { status.textContent = text; };
        function action(parent, text, fn) {
            const button = make('button', parent, text);
            button.type = 'button';
            button.addEventListener('click', () => {
                try {
                    fn();
                } catch (error) {
                    message(error.message);
                }
            });
        }
        action(panel, 'Reset local game data', () => {
            if (confirm('Delete all locally saved games, cartridges and map versions for this wiki?')) {
                resetLocalData();
                location.reload();
            }
        });
        const enabledLabel = make('label', panel);
        const enabled = make('input', enabledLabel);
        enabled.type = 'checkbox';
        enabledLabel.append(' Enable debug map versions');
        const choices = [];
        let config;
        try {
            config = store.settings(gameId);
        } catch (error) {
            config = { enabled: false, selections: [] };
            message(error.message);
        }
        enabled.checked = config.enabled;
        for (const [mapId, descriptor] of Object.entries(descriptors)) {
            const row = make('div', panel);
            row.className = 'cw-debug-map';
            const label = make('label', row, descriptor.name || mapId);
            const select = make('select', label);
            const wanted = config.selections.find(s => s.mapId === mapId)?.version || '';
            function refresh(preferred) {
                select.replaceChildren();
                make('option', select, 'Original').value = '';
                for (const record of store.list(gameId, mapId)) {
                    if (record.format === descriptor.format) {
                        make('option', select, record.version).value = record.version;
                    }
                }
                select.value = preferred;
                if (select.selectedIndex < 0) {
                    select.value = '';
                }
            }
            try {
                refresh(wanted);
            } catch (error) {
                message(error.message);
            }
            choices.push({ mapId, select });
            if (descriptor.editable) {
                const editor = make('details', row);
                make('summary', editor, 'Edit map JSON');
                const name = make('input', editor);
                name.type = 'text';
                name.maxLength = 64;
                name.placeholder = 'New version name';
                name.setAttribute('aria-label', 'New version name');
                const data = make('textarea', editor);
                data.rows = 7;
                data.setAttribute('aria-label', 'Map JSON');
                function loadData() {
                    const record = select.value ? store.get(gameId, mapId, select.value) : null;
                    data.value = JSON.stringify(record?.data ?? descriptor.data, null, 2);
                }
                function save(version, replace) {
                    const value = JSON.parse(data.value);
                    if (descriptor.validate && descriptor.validate(value) === false) {
                        throw Error('Invalid map JSON.');
                    }
                    const record = store.save(gameId, mapId, version, descriptor.format, value, { replace });
                    refresh(record.version);
                    loadData();
                    message('Version saved. Apply settings to play it.');
                }
                try {
                    loadData();
                } catch (error) {
                    message(error.message);
                }
                select.addEventListener('change', () => {
                    try {
                        loadData();
                    } catch (error) {
                        message(error.message);
                    }
                });
                action(editor, 'Save as new', () => save(name.value, false));
                action(editor, 'Update selected', () => {
                    if (select.value && window.confirm('Overwrite this saved version?')) {
                        save(select.value, true);
                    }
                });
                action(editor, 'Delete selected', () => {
                    if (select.value && window.confirm('Delete this saved version?')) {
                        store.remove(gameId, mapId, select.value);
                        refresh('');
                        loadData();
                        message('Version deleted.');
                    }
                });
            }
        }
        if (!choices.length) {
            enabled.disabled = true;
            make('p', panel, 'This game has no registered editable maps.');
        } else {
            action(panel, 'Apply & restart', () => {
                if (!window.confirm('Restart? Unsaved gameplay progress will be lost.')) {
                    return;
                }
                const selections = choices.filter(c => c.select.value).map(c => ({
                    mapId: c.mapId,
                    version: c.select.value,
                }));
                store.configure(gameId, enabled.checked, selections);
                if (onApply) {
                    onApply();
                } else {
                    window.location.reload();
                }
            });
        }
        if (session.warnings.length) {
            message(session.warnings.join(' '));
            panel.open = true;
        } else if (session.enabled) {
            const versions = Object.entries(session.versions).map(([id, version]) => id + ': ' + version);
            message(versions.length ? 'Loaded: ' + versions.join(', ') : 'Debug on; using original maps.');
        }
        panel.append(status);
        container.append(panel);
        return panel;
    }

    function createDebugOptions(descriptors) {
        const enabled = new Set();
        const ids = Object.keys(descriptors);
        return Object.freeze({
            isEnabled(id) { return enabled.has(id); },
            set(id, value) {
                if (!Object.hasOwn(descriptors,id)) return;
                if (value) enabled.add(id);
                else enabled.delete(id);
            },
            ids: Object.freeze(ids)
        });
    }

    function addDebugOptions(panel, descriptors, state) {
        if (!state.ids.length) return;
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = 'Debug mode';
        group.append(legend);
        const controls = new Map();
        for (const id of state.ids) {
            const label = document.createElement('label');
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = state.isEnabled(id);
            checkbox.addEventListener('change',()=>state.set(id,checkbox.checked));
            label.append(checkbox,' '+(descriptors[id].label || id));
            group.append(label,document.createElement('br'));
            controls.set(id,checkbox);
        }
        for (const [label,value] of [['Enable all',true],['Disable all',false]]) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.addEventListener('click',()=>{
                for (const [id,checkbox] of controls) {
                    state.set(id,value);
                    checkbox.checked=value;
                }
            });
            group.append(button);
        }
        panel.append(group);
    }

    let activeShell = null;
    function mount(game, options = {}) {
        if (!game || typeof game.start !== 'function') {
            throw new TypeError('ConsoleWrapper.mount requires a game with start({ canvas, input })');
        }
        const container = options.container || document.body;
        const gameId = game.id || options.gameId;
        const descriptors = game.debugMaps || {};
        const debug = options.debugSession || (gameId ? resolveMaps(gameId, descriptors, mapVersions) : {
            enabled: false, maps: {}, versions: {}, warnings: [],
        });
        const debugDescriptors = game.debugOptions || {};
        const debugOptions = createDebugOptions(debugDescriptors);
        let settingsPanel;
        const width = options.width ?? game.width ?? 160;
        const height = options.height ?? game.height ?? 144;
        if (!Number.isInteger(width) || width < 1 ||
            !Number.isInteger(height) || height < 1) {
            throw new RangeError('Game dimensions must be positive integers');
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', options.title || game.title || 'Game screen');
        const keys = { ...defaults, ...options.keys };
        const held = new Map();
        const buttons = {};
        const cleanups = [];

        function element(tag, className) {
            const node = document.createElement(tag);
            node.className = className;
            return node;
        }
        function listen(node, type, handler) {
            node.addEventListener(type, handler);
            cleanups.push(() => node.removeEventListener(type, handler));
        }
        function isDown(action) {
            return Array.from(held.values()).includes(action);
        }
        function redraw() {
            Object.keys(buttons).forEach(action => {
                buttons[action].classList.toggle('is-down', isDown(action));
            });
        }
        // Notify the game only on logical transitions, not keyboard repeats
        // or a second finger/key holding the same action.
        function press(source, action) {
            if (!Object.hasOwn(labels, action)) return;
            if (held.get(source) === action) return;
            if (held.has(source)) release(source);
            const wasDown = isDown(action);
            held.set(source, action);
            redraw();
            if (!wasDown) game.onButtonDown?.(action);
        }
        function release(source) {
            if (!held.has(source)) return;
            const action = held.get(source);
            held.delete(source);
            redraw();
            if (!isDown(action)) game.onButtonUp?.(action);
        }
        function reset() {
            const actions = new Set(held.values());
            held.clear();
            directionPointers.clear();
            redraw();
            actions.forEach(action => game.onButtonUp?.(action));
        }
        const input = Object.freeze({ isDown });

        const shell = element('div', 'cw-shell');
        shell.tabIndex = -1;
        const screen = element('div', 'cw-screen');
        const displayWidth = options.displayWidth ?? game.displayWidth ?? 512;
        if (!Number.isFinite(displayWidth) || displayWidth < 1) {
            throw new RangeError('Display width must be positive');
        }
        shell.style.maxWidth = displayWidth + 'px';
        if (game.pixelated === false) canvas.style.imageRendering = 'auto';
        const controls = element('div', 'cw-controls');
        const dpad = element('div', 'cw-dpad');
        const face = element('div', 'cw-face');
        const system = element('div', 'cw-system');
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Game controls');
        system.setAttribute('role', 'group');
        system.setAttribute('aria-label', 'System controls');
        container.append(shell);
        shell.append(screen, controls, system);
        screen.append(canvas);
        // Fit whole source pixels to whole device pixels, including fractional DPR.
        if (game.pixelated !== false) {
            const fit = () => {
                const style = getComputedStyle(screen);
                const available = screen.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                const dpr = window.devicePixelRatio || 1;
                const scale = Math.floor(available * dpr / width);
                canvas.style.width = (scale >= 1 ? width * scale / dpr : available) + 'px';
                canvas.style.height = 'auto';
                canvas.style.marginInline = 'auto';
            };
            if (typeof ResizeObserver !== 'undefined') {
                const pixelObserver = new ResizeObserver(fit);
                pixelObserver.observe(screen);
                cleanups.push(() => pixelObserver.disconnect());
            }
            listen(window, 'resize', fit);
            fit();
        }
        controls.append(dpad, face);

        function addButton(action, parent) {
            const button = element('button', 'cw-button cw-' + action);
            button.type = 'button';
            button.textContent = labels[action];
            button.setAttribute('aria-label', action.length === 1
                ? action.toUpperCase() : action[0].toUpperCase() + action.slice(1));
            buttons[action] = button;
            parent.append(button);
            if (parent !== dpad) {
                listen(button, 'pointerdown', event => {
                    if (event.button !== 0) return;
                    event.preventDefault();
                    button.setPointerCapture(event.pointerId);
                    press('pointer:' + event.pointerId, action);
                });
            }
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
                listen(button, type, event => release('pointer:' + event.pointerId));
            });
            listen(button, 'keydown', event => {
                if (event.key !== ' ' && event.key !== 'Enter') return;
                event.preventDefault();
                event.stopPropagation();
                press('button:' + action, action);
            });
            listen(button, 'keyup', event => {
                if (event.key !== ' ' && event.key !== 'Enter') return;
                event.preventDefault();
                event.stopPropagation();
                release('button:' + action);
            });
            listen(button, 'blur', () => release('button:' + action));
            let timer;
            // Assistive technology can click without a pointer.
            listen(button, 'click', event => {
                if (event.detail !== 0) return;
                press('click:' + action, action);
                clearTimeout(timer);
                timer = setTimeout(() => release('click:' + action), 100);
            });
            cleanups.push(() => clearTimeout(timer));
            listen(button, 'contextmenu', event => event.preventDefault());
        }

        ['up', 'left', 'right', 'down'].forEach(action => addButton(action, dpad));
        dpad.append(element('span', 'cw-center'));

        // Capture on the whole D-pad, but hit-test the current finger position.
        // The center and spaces outside the cross are neutral.
        const directionPointers = new Set();
        function updateDirection(event) {
            const source = 'pointer:' + event.pointerId;
            const target = document.elementFromPoint(event.clientX, event.clientY);
            const action = ['up', 'left', 'right', 'down'].find(direction =>
                buttons[direction].contains(target));
            if (action) {
                press(source, action);
            } else {
                release(source);
            }
        }
        listen(dpad, 'pointerdown', event => {
            if (event.button !== 0) return;
            event.preventDefault();
            directionPointers.add(event.pointerId);
            dpad.setPointerCapture(event.pointerId);
            updateDirection(event);
        });
        listen(dpad, 'pointermove', event => {
            if (directionPointers.has(event.pointerId)) {
                updateDirection(event);
            }
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            listen(dpad, type, event => {
                directionPointers.delete(event.pointerId);
                release('pointer:' + event.pointerId);
            });
        }
        ['b', 'a'].forEach(action => addButton(action, face));
        ['select', 'start'].forEach(action => addButton(action, system));

        // Mobile browsers may blur the canvas after a touch on the casing.
        // Logical console activation is independent of transient DOM focus.
        function activate() {
            activeShell = shell;
            shell.classList.add('is-active');
        }
        function deactivate() {
            shell.classList.remove('is-active');
            if (activeShell === shell) {
                activeShell = null;
            }
            reset();
        }
        function focusConsole() {
            activate();
            canvas.focus({ preventScroll: true });
        }
        listen(shell, 'focusin', activate);
        listen(shell, 'pointerdown', event => {
            if (event.button !== 0) {
                return;
            }
            event.preventDefault();
            focusConsole();
        });
        listen(shell, 'click', event => {
            if (!event.target.closest('button')) {
                focusConsole();
            }
        });
        listen(document, 'focusin', event => {
            if (!shell.contains(event.target) &&
                event.target !== document.body &&
                event.target !== document.documentElement) {
                deactivate();
            }
        });
        listen(document, 'pointerdown', event => {
            if (!shell.contains(event.target)) {
                const focused = document.activeElement;
                if (shell.contains(focused)) {
                    focused.blur();
                }
                deactivate();
            }
        });

        if (options.keyboard !== false) {
            listen(window, 'keydown', event => {
                if (activeShell !== shell) return;
                if (event.target && (event.target.isContentEditable ||
                    /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
                if (event.ctrlKey || event.metaKey || event.altKey) return;
                if (!Object.hasOwn(keys, event.code)) return;
                const action = keys[event.code];
                if (!Object.hasOwn(labels, action)) return;
                event.preventDefault();
                press('key:' + event.code, action);
            });
            listen(window, 'keyup', event => {
                if (held.has('key:' + event.code)) {
                    event.preventDefault();
                    release('key:' + event.code);
                }
            });
        }
        listen(window, 'blur', deactivate);
        listen(window, 'pagehide', deactivate);
        listen(document, 'visibilitychange', () => {
            if (document.hidden) deactivate();
        });
        let destroyed = false;
        function destroy() {
            if (destroyed) return;
            destroyed = true;
            if (activeShell === shell) activeShell = null;
            try {
                reset();
            } finally {
                cleanups.forEach(cleanup => cleanup());
                try {
                    game.stop?.();
                } finally {
                    shell.remove();
                    settingsPanel?.remove();
                }
            }
        }

        // The console owns the canvas and the input; the game owns its loop.
        try {
            if (gameId) {
                settingsPanel = addDebugSettings(container, gameId, descriptors, debug, options.onDebugApply, mapVersions);
            }
            if (debugOptions.ids.length) {
                if (!settingsPanel) {
                    settingsPanel = document.createElement('details');
                    settingsPanel.className = 'cw-debug-settings';
                    const summary = document.createElement('summary');
                    summary.textContent = 'Console settings';
                    settingsPanel.append(summary);
                    container.append(settingsPanel);
                }
                addDebugOptions(settingsPanel,debugDescriptors,debugOptions);
            }
            game.start({ canvas, input, debug, debugOptions });
        } catch (error) {
            destroy();
            throw error;
        }
        return { canvas, input, debug, debugOptions, reset, destroy };
    }
    globalThis.ConsoleWrapper = {
        mount,
        mapVersions,
        createMapStore,
        resetLocalData,
        resolveMaps: (gameId, descriptors, store = mapVersions) => resolveMaps(gameId, descriptors, store),
        exampleMapDescriptor,
    };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = globalThis.ConsoleWrapper;
    }
}());
