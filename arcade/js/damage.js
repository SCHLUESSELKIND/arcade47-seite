export const DAMAGE_TEST_VALUES = Object.freeze({ maxImpacts: 16, burstTicks: 20, particles: 12 });
export function drawHitBursts(ctx, match) {
    if (match.phase !== 'fighting')
        return;
    for (const impact of match.impacts) {
        const age = impact.remainingTicks - match.remainingTicks;
        if (age < 0 || age >= DAMAGE_TEST_VALUES.burstTicks)
            continue;
        const direction = impact.target === 'player' ? -1 : 1;
        ctx.save();
        ctx.globalAlpha = 1 - age / DAMAGE_TEST_VALUES.burstTicks;
        for (let i = 0; i < DAMAGE_TEST_VALUES.particles; i++) {
            const spread = 6 + age * (1.7 + i % 4 * .5);
            const px = impact.x + direction * (5 + spread * (.4 + i % 3 * .3));
            const py = 680 + impact.y + (i % 5 - 2) * (4 + age * 1.3) + age * age * .08;
            ctx.fillStyle = i % 2 ? '#b82d29' : '#ef342b';
            ctx.beginPath();
            const size = 3 + i % 4;
            ctx.moveTo(px - size, py);
            ctx.lineTo(px, py - size);
            ctx.lineTo(px + size * 1.8, py + 2);
            ctx.lineTo(px + 1, py + size);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
}
