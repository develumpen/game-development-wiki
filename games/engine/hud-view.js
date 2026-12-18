export const HUD_HEIGHT = 24;

function heart(art, x, y) {
    const rows = ['0110110','1111111','1111111','0111110','0011100','0001000'];
    rows.forEach((row, dy) => {
        [...row].forEach((pixel, dx) => {
            if (pixel === '1') {
                art.rect(x + dx, y + dy, 1, 1, 15);
            }
        });
    });
    art.rect(x + 1, y + 1, 1, 1, 3);
}

export function drawHud(art, {width, location, hp, maxHp}) {
    const right = width - 112;
    art.rect(0, 0, width, HUD_HEIGHT, 0);
    art.rect(1, 1, width - 2, HUD_HEIGHT - 3, 1);
    art.rect(2, HUD_HEIGHT - 3, width - 4, 1, 12);
    art.rect(5, 4, 2, 14, 13);
    art.font('LOCATION', 11, 4, 9);
    art.font(String(location).slice(0, Math.floor((right - 17) / 6)), 11, 12, 3);
    art.rect(right - 4, 4, 1, 14, 2);
    heart(art, right, 4);
    art.font('HP ' + hp + '/' + maxHp, right + 11, 4, 3);
    const barX = right;
    const barWidth = width - barX - 5;
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    const fill = Math.round((barWidth - 2) * ratio);
    art.rect(barX, 12, barWidth, 7, 0);
    art.rect(barX + 1, 13, barWidth - 2, 5, 6);
    if (fill > 0) {
        art.rect(barX + 1, 13, fill, 5, ratio <= .25 ? 15 : ratio <= .5 ? 13 : 11);
        art.rect(barX + 1, 13, fill, 1, ratio <= .25 ? 13 : 3);
    }
}
