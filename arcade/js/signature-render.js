import { signatureDefinition, signatureAge, signatureBox } from './signatures.js';
export function drawSignatureEffects(ctx, match) {
    if (match.phase !== 'fighting')
        return;
    for (const side of ['player', 'opponent']) {
        const s = match.signatures[side];
        if (!s.ticks)
            continue;
        const d = signatureDefinition(match, side), a = side === 'player' ? match.fighter : match.opponent, dir = side === 'player' ? 1 : -1, age = signatureAge(s, d), x = a.x + 56, y = 680 + a.y;
        ctx.save();
        ctx.lineWidth = 3;
        if (age < d.windup) {
            ctx.strokeStyle = '#e5bc49';
            ctx.beginPath();
            ctx.arc(x, y - 120, 38 + age, Math.PI * .1, Math.PI * 1.8);
            ctx.stroke();
        }
        const box = signatureBox(match, side);
        if (box && !s.connected) {
            const px = box.x + box.width / 2, py = 680 + box.y;
            ctx.save();
            ctx.translate(px, py);
            if (d.kind === 'ember') {
                ctx.rotate(dir * age * .17);
                ctx.fillStyle = '#e1d5bc';
                ctx.fillRect(-17, -4, 28, 8);
                ctx.fillStyle = '#b27a44';
                ctx.fillRect(-18, -4, 8, 8);
                ctx.fillStyle = '#f04821';
                ctx.fillRect(11, -5, 5, 10);
                ctx.fillStyle = '#ffc160';
                ctx.beginPath();
                ctx.moveTo(15, 0);
                ctx.lineTo(28, -7);
                ctx.lineTo(24, 3);
                ctx.lineTo(16, 7);
                ctx.fill();
            }
            else if (d.kind === 'pellet') {
                ctx.rotate(age * .2);
                ctx.fillStyle = '#ded7c4';
                ctx.strokeStyle = '#8d887b';
                ctx.beginPath();
                ctx.moveTo(-11, -3);
                ctx.lineTo(-4, -10);
                ctx.lineTo(6, -8);
                ctx.lineTo(12, 2);
                ctx.lineTo(3, 9);
                ctx.lineTo(-9, 7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#eee9dc';
                ctx.fillRect(-21, -4, 3, 3);
                ctx.fillRect(-30, 3, 2, 2);
            }
            else if (d.kind === 'notice') {
                ctx.rotate(Math.sin(age * .3) * .2);
                ctx.fillStyle = '#c8b6bb';
                ctx.fillRect(-30, -10, 60, 37);
                ctx.fillStyle = '#30272b';
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('WEITER!', 0, 4);
                ctx.fillRect(-22, 13, 44, 2);
            }
            else if (d.kind === 'toolbox') {
                ctx.fillStyle = '#555e45';
                ctx.fillRect(-24, 0, 48, 28);
                ctx.strokeStyle = '#1a1b15';
                ctx.strokeRect(-24, 0, 48, 28);
                ctx.strokeRect(-9, -8, 18, 8);
                ctx.fillStyle = '#c3ad71';
                ctx.fillRect(-2, 10, 4, 8);
            }
            ctx.restore();
        }
        if (age >= d.windup && age < d.windup + d.active) {
            if (d.kind === 'ram' || d.kind === 'feint') {
                ctx.strokeStyle = d.kind === 'ram' ? '#aa9073' : '#dad3c1';
                for (let i = 0; i < 4; i++) {
                    ctx.beginPath();
                    ctx.moveTo(x - dir * (65 + i * 12), y - 25 - i * 24);
                    ctx.lineTo(x - dir * (115 + i * 15), y - 25 - i * 24);
                    ctx.stroke();
                }
            }
            else if (d.kind === 'spin') {
                ctx.strokeStyle = '#e5bc49';
                ctx.beginPath();
                ctx.ellipse(x, y - 115, 105, 40, age * .07, 0, Math.PI * 1.7);
                ctx.stroke();
            }
            else if (d.kind === 'sound') {
                ctx.strokeStyle = '#d9d2bb';
                for (let i = 1; i <= 3; i++) {
                    ctx.beginPath();
                    ctx.arc(x + dir * 40, y - 200, i * 60, dir === 1 ? -.7 : Math.PI - .7, dir === 1 ? .7 : Math.PI + .7);
                    ctx.stroke();
                }
                ctx.fillStyle = '#282924';
                ctx.fillRect(x + dir * 40 - 4, y - 210, 8, 28);
            }
            else if (d.kind === 'stamp') {
                ctx.fillStyle = '#9f3f33';
                ctx.fillRect(x - 44, y - 42, 88, 30);
                ctx.fillStyle = '#eee1c4';
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('HAUSVERBOT', x, y - 23);
                ctx.strokeStyle = '#ae8061';
                ctx.beginPath();
                ctx.ellipse(x + dir * 130, y - 8, 100, 10, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            else if (d.kind === 'grab') {
                ctx.strokeStyle = '#e8c275';
                ctx.beginPath();
                ctx.arc(x + dir * 95, y - 135, 32, -1.2, 1.2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
}
