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
        Game.start = function ({ canvas, input }) {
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
