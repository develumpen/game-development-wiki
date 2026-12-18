/* Adapt the original Mozilla Game object to the console's game interface. */
(function () {
    // common.js normally starts itself using a pre-existing canvas.
    // The console now owns startup and creates that canvas instead.
    window.onload = null;

    document.addEventListener('DOMContentLoaded', function () {
        const actions = { 37: 'left', 38: 'up', 39: 'right', 40: 'down',
            88: 'a', 90: 'b', 16: 'select', 13: 'start' };
        const original = Keyboard.isDown;
        const originalTick = Game.tick;
        let running = false;

        Game.width = 512;
        Game.height = 512;
        Game.title = document.title;
        // Standalone and embedded forms share the same stable example ID.
        const route = window.location.pathname.split('/').filter(Boolean);
        Game.id = 'example-' + route.slice(-2).join('-').replace(/\.html$/, '');
        if (typeof map !== 'undefined') {
            Game.debugMaps = { main: ConsoleWrapper.exampleMapDescriptor(map) };
        }
        Game.start = function ({ canvas, input, debug }) {
            if (debug.maps.main) {
                Object.assign(map, debug.maps.main);
            }
            running = true;
            Keyboard.isDown = function (keyCode) {
                return Object.hasOwn(actions, keyCode)
                    ? input.isDown(actions[keyCode])
                    : original.call(this, keyCode);
            };
            Game.tick = function (elapsed) {
                if (running) originalTick(elapsed);
            };
            Game.run(canvas.getContext('2d'));
        };
        Game.stop = function () {
            running = false;
        };

        ConsoleWrapper.mount(Game, {
            container: document.getElementById('console')
        });
    });
}());
