/* Wiki console wrapper: native DOM controls, independent of the game loop. */
(function () {
    'use strict';
    const labels = { up: '↑', down: '↓', left: '←', right: '→',
        a: 'A', b: 'B', select: 'Select', start: 'Start' };
    const defaults = { ArrowUp: 'up', ArrowDown: 'down',
        ArrowLeft: 'left', ArrowRight: 'right', KeyX: 'a', KeyZ: 'b',
        ShiftLeft: 'select', ShiftRight: 'select', Enter: 'start' };

    let activeShell = null;
    function mount(game, options = {}) {
        if (!game || typeof game.start !== 'function') {
            throw new TypeError('ConsoleWrapper.mount requires a game with start({ canvas, input })');
        }
        const container = options.container || document.body;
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
            redraw();
            actions.forEach(action => game.onButtonUp?.(action));
        }
        const input = Object.freeze({ isDown });

        const shell = element('div', 'cw-shell');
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
            listen(button, 'pointerdown', event => {
                if (event.button !== 0) return;
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                press('pointer:' + event.pointerId, action);
            });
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
        ['b', 'a'].forEach(action => addButton(action, face));
        ['select', 'start'].forEach(action => addButton(action, system));

        if (options.keyboard !== false) {
            const activate = () => { activeShell = shell; };
            listen(shell, 'focusin', activate);
            listen(shell, 'pointerdown', () => { activate(); canvas.focus({ preventScroll: true }); });
            listen(document, 'focusin', event => { if (!shell.contains(event.target)) reset(); });
            listen(document, 'pointerdown', event => { if (!shell.contains(event.target)) { if (activeShell === shell) activeShell = null; reset(); } });
            listen(window, 'keydown', event => {
                if (activeShell !== shell || !shell.contains(document.activeElement)) return;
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
        listen(window, 'blur', reset);
        listen(window, 'pagehide', reset);
        listen(document, 'visibilitychange', () => {
            if (document.hidden) reset();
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
                }
            }
        }

        // The console owns the canvas and the input; the game owns its loop.
        try {
            game.start({ canvas, input });
        } catch (error) {
            destroy();
            throw error;
        }
        return { canvas, input, reset, destroy };
    }
    window.ConsoleWrapper = { mount };
}());
