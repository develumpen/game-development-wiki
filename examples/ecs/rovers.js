import { World, runSystems } from '../../games/engine/ecs.js';

const lanes = ['mint', 'amber', 'lilac'];
const left = 20;
const right = 139;

export function createRovers() {
    const world = new World();
    const colors = ['#52e4bc', '#ffbc55', '#c4a0ff'];
    for (const [index, id] of lanes.entries()) {
        world.create(id);
        world.set(id, 'position', { x: 34 + index * 36, y: 22 + index * 42 });
        world.set(id, 'body', { color: colors[index] });
    }
    world.set('mint', 'velocity', { x: 30 });
    world.set('lilac', 'velocity', { x: -30 });
    world.set('amber', 'lamp', {});
    world.set('lilac', 'lamp', {});
    return world;
}

export function toggle(world, id, type) {
    if (world.has(id, type)) {
        world.remove(id, type);
    } else {
        world.set(id, type, type === 'velocity' ? { x: 30 } : {});
    }
}

export function drive(world, { dt }) {
    for (const id of world.query('position', 'velocity')) {
        const position = world.get(id, 'position');
        const velocity = world.get(id, 'velocity');
        position.x += velocity.x * dt;

        // Reflect the distance past the bumper to preserve speed at the ends.
        if (position.x < left || position.x > right) {
            const edge = position.x < left ? left : right;
            position.x = 2 * edge - position.x;
            velocity.x *= -1;
        }
    }
}

function paint(world, { context, selected }) {
    function rect(x, y, width, height, color) {
        context.fillStyle = color;
        context.fillRect(x, y, width, height);
    }

    rect(0, 0, 160, 128, '#0b1528');
    for (const [index, id] of lanes.entries()) {
        const y = 22 + index * 42;
        const color = world.get(id, 'body').color;
        rect(3, y - 19, 154, 38, id === selected ? color : '#304261');
        rect(4, y - 18, 152, 36, '#172840');
        for (let x = 14; x < 150; x += 12) {
            rect(x, y, 6, 1, '#415471');
        }
        for (const x of [7, 150]) {
            rect(x, y - 6, 3, 13, '#7084a2');
        }
    }

    for (const id of world.query('position', 'body')) {
        const position = world.get(id, 'position');
        const x = Math.round(position.x);
        const y = position.y;
        const color = world.get(id, 'body').color;
        rect(x - 9, y + 5, 19, 4, '#091424');
        rect(x - 9, y - 4, 18, 9, color);
        rect(x - 6, y - 8, 12, 4, color);
        rect(x - 4, y - 7, 8, 3, '#17304a');
        rect(x - 6, y - 2, 12, 4, '#243651');
        rect(x - 4, y - 1, 2, 2, '#eefbff');
        rect(x + 2, y - 1, 2, 2, '#eefbff');
        for (const offset of [-7, 3]) {
            rect(x + offset, y + 3, 5, 5, '#081222');
            rect(x + offset + 1, y + 4, 3, 3, '#7b90a6');
        }
        if (id === selected) {
            rect(x - 3, y + 13, 7, 1, color);
            rect(x - 1, y + 11, 3, 2, color);
        }
    }

    for (const id of world.query('position', 'lamp')) {
        const position = world.get(id, 'position');
        const x = Math.round(position.x);
        const y = position.y - 11;
        rect(x - 5, y - 2, 11, 5, '#ffcb592e');
        rect(x - 2, y - 1, 5, 3, '#ffbe3d');
        rect(x - 1, y - 2, 3, 3, '#fffac2');
        rect(x, y - 5, 1, 2, '#ffdf86');
        rect(x - 6, y - 1, 2, 1, '#ffdf86');
        rect(x + 5, y - 1, 2, 1, '#ffdf86');
    }
}

export function mount(container) {
    let world = createRovers();
    let index = 0;
    let paused = false;
    let frame;
    const host = document.createElement('div');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    container.append(host, status);

    function report() {
        const moving = [...world.query('position', 'velocity')];
        const lit = [...world.query('position', 'lamp')];
        status.textContent = [
            paused ? 'Paused' : 'Running',
            'Selected ' + lanes[index],
            'Drive matches ' + (moving.join(', ') || 'none'),
            'Lamp matches ' + (lit.join(', ') || 'none')
        ].join(' · ');
    }

    const consoleView = ConsoleWrapper.mount({
        title: 'Rover workshop',
        width: 160,
        height: 128,
        displayWidth: 480,
        start({ canvas }) {
            const context = canvas.getContext('2d');
            context.imageSmoothingEnabled = false;
            let previous = performance.now();
            function tick(now) {
                const dt = paused ? 0 : Math.min((now - previous) / 1000, 0.05);
                previous = now;
                runSystems(world, [drive, paint], { dt, context, selected: lanes[index] });
                frame = requestAnimationFrame(tick);
            }
            report();
            tick(previous);
        },
        onButtonDown(button) {
            if (button === 'up' || button === 'down') {
                const step = button === 'up' ? -1 : 1;
                index = (index + step + lanes.length) % lanes.length;
            } else if (button === 'a' || button === 'b') {
                toggle(world, lanes[index], button === 'a' ? 'velocity' : 'lamp');
            } else if (button === 'start') {
                paused = !paused;
            } else if (button === 'select') {
                world = createRovers();
                index = 0;
                paused = false;
            }
            report();
        },
        stop() {
            cancelAnimationFrame(frame);
        }
    }, { container: host });

    return {
        stop() {
            consoleView.destroy();
            host.remove();
            status.remove();
        }
    };
}
