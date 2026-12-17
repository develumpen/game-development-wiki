/* Compatibility layer: original Mozilla demo sources stay unchanged. */
document.addEventListener('DOMContentLoaded', function () {
    const pad = ConsoleWrapper.mount(document.getElementById('demo'));
    const actions = { 37: 'left', 38: 'up', 39: 'right', 40: 'down',
        88: 'a', 90: 'b', 16: 'select', 13: 'start' };
    const original = Keyboard.isDown;
    Keyboard.isDown = function (keyCode) {
        return Object.hasOwn(actions, keyCode)
            ? pad.isDown(actions[keyCode])
            : original.call(this, keyCode);
    };
});
