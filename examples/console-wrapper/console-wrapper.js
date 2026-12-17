/* Wiki console wrapper: native DOM controls, independent of the game loop. */
(function () {
    'use strict';
    const labels = { up: '↑', down: '↓', left: '←', right: '→',
        a: 'A', b: 'B', select: 'Select', start: 'Start' };
    const defaults = { ArrowUp: 'up', ArrowDown: 'down',
        ArrowLeft: 'left', ArrowRight: 'right', KeyX: 'a', KeyZ: 'b',
        ShiftLeft: 'select', ShiftRight: 'select', Enter: 'start' };

    function mount(canvas, options = {}) {
        if (!canvas || !canvas.parentNode) throw new Error('Canvas required');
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
        function press(source, action) {
            if (!Object.hasOwn(labels, action)) return;
            held.set(source, action);
            redraw();
        }
        function release(source) {
            if (held.delete(source)) redraw();
        }
        function reset() {
            held.clear();
            redraw();
        }

        const shell = element('div', 'cw-shell');
        const screen = element('div', 'cw-screen');
        const controls = element('div', 'cw-controls');
        const dpad = element('div', 'cw-dpad');
        const face = element('div', 'cw-face');
        const system = element('div', 'cw-system');
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Game controls');
        system.setAttribute('role', 'group');
        system.setAttribute('aria-label', 'System controls');
        canvas.parentNode.insertBefore(shell, canvas);
        shell.append(screen, controls, system);
        screen.append(canvas);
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
            listen(window, 'keydown', event => {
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
        return {
            isDown,
            reset,
            destroy() {
                reset();
                cleanups.forEach(cleanup => cleanup());
                if (shell.parentNode) {
                    shell.parentNode.insertBefore(canvas, shell);
                    shell.remove();
                }
            }
        };
    }
    window.ConsoleWrapper = { mount };
}());
