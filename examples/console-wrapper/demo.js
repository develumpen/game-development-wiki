/* A small game using the same interface as all future wiki examples. */
export function mount(container) {
const game = {
    id: 'example-input-playground',
    width: 480,
    height: 480,
    displayWidth: 512,
    pixelated: false,
    title: 'Input playground',
    x: 80,
    y: 64,
    color: 0,
    paused: false,
    lastButton: 'none',

    start({ canvas, input }) {
        this.ctx = canvas.getContext('2d');
        this.ctx.scale(canvas.width / 160, canvas.height / 160);
        this.input = input;
        let previous = performance.now();
        const frame = now => {
            const dt = Math.min((now - previous) / 1000, 0.05);
            previous = now;
            if (!this.paused) {
                const speed = 60 * dt;
                this.x += speed * (Number(input.isDown('right')) - Number(input.isDown('left')));
                this.y += speed * (Number(input.isDown('down')) - Number(input.isDown('up')));
                this.x = Math.max(8, Math.min(152, this.x));
                this.y = Math.max(8, Math.min(104, this.y));
            }
            this.draw();
            this.frame = requestAnimationFrame(frame);
        };
        this.frame = requestAnimationFrame(frame);
    },

    onButtonDown(button) {
        this.lastButton = button;
        if (button === 'a') this.color = (this.color + 1) % 3;
        if (button === 'b') { this.x = 80; this.y = 64; }
        if (button === 'select') this.color = 0;
        if (button === 'start') this.paused = !this.paused;
    },

    draw() {
        const ctx = this.ctx;
        ctx.fillStyle = '#e2e8cf';
        ctx.fillRect(0, 0, 160, 160);
        ctx.fillStyle = ['#365d56', '#a24662', '#655b9b'][this.color];
        ctx.fillRect(Math.round(this.x) - 6, Math.round(this.y) - 6, 12, 12);
        ctx.fillStyle = '#263b36';
        ctx.font = '8px monospace';
        ctx.fillText('D-pad: move', 8, 122);
        ctx.fillText('A: color  B: center', 8, 132);
        ctx.fillText('Select: reset  Start: pause', 8, 142);
        ctx.fillText(this.paused ? 'PAUSED' : 'Last: ' + this.lastButton, 8, 152);
    },

    stop() {
        cancelAnimationFrame(this.frame);
    }
};

return ConsoleWrapper.mount(game, { container });
}
