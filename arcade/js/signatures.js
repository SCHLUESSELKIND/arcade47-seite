import { TEST_VALUES } from './core.js';
const base = { windup: 18, active: 24, recovery: 20, cooldown: 300, reach: 160, top: -160, height: 50, damage: 3, speed: 0 };
export const SIGNATURES = {
    kevin: { ...base, name: 'GLUTWURF', kind: 'ember', active: 40, reach: 520, speed: 13, height: 14 },
    mandy: { ...base, name: 'ICH HELF DIR', kind: 'grab', windup: 24, active: 8, reach: 80, damage: 4 },
    andi: { ...base, name: 'FÖRDERKORB', kind: 'ram', windup: 26, active: 24, reach: 40, top: -120, height: 100, speed: 12, damage: 4, cooldown: 360 },
    dennis: { ...base, name: 'RAUM EINNEHMEN', kind: 'spin', active: 30, reach: 165, top: -175, height: 130 },
    karla: { ...base, name: 'FACHLICHE WEITERLEITUNG', kind: 'notice', active: 45, reach: 540, speed: 12, height: 50, damage: 1 },
    bernd: { ...base, name: 'HAUSVERBOT', kind: 'stamp', windup: 32, active: 12, reach: 230, top: -42, height: 42, damage: 4, cooldown: 360 },
    ronnie: { ...base, name: 'RÜCKKOPPLUNG', kind: 'sound', windup: 28, active: 14, reach: 290, top: -218, height: 28 },
    ali: { ...base, name: 'WERKZEUGPAUSE', kind: 'toolbox', windup: 24, active: 100, reach: 260, top: -34, height: 34, speed: 8, damage: 3, cooldown: 420 },
    brudi: { ...base, name: 'REGISTERWECHSEL', kind: 'feint', windup: 20, active: 18, reach: 65, speed: 14, damage: 3 },
    karlo: { ...base, name: 'KOKSPOPEL', kind: 'pellet', windup: 26, active: 46, reach: 600, speed: 14, height: 18, damage: 3, cooldown: 360 },
};
export function createSignature() { return { ticks: 0, cooldown: 0, connected: false, launchX: 0, launchY: 0, uses: 0 }; }
export function signatureAge(s, d) { return d.windup + d.active + d.recovery - s.ticks; }
export function signatureActive(s, d) { const a = signatureAge(s, d); return s.ticks > 0 && a >= d.windup && a < d.windup + d.active; }
function actor(match, side) { return side === 'player' ? match.fighter : match.opponent; }
export function signatureDefinition(match, side) { return SIGNATURES[side === 'player' ? match.rules.player : match.rules.opponent]; }
export function prepareSignature(match, side, pressed) {
    const s = match.signatures[side], a = actor(match, side), other = actor(match, side === 'player' ? 'opponent' : 'player'), d = signatureDefinition(match, side), direction = side === 'player' ? 1 : -1;
    s.cooldown = Math.max(0, s.cooldown - 1);
    s.ticks = Math.max(0, s.ticks - 1);
    if (pressed && !s.ticks && !s.cooldown && !a.attackTicks && !a.guarding && a.y === 0) {
        s.ticks = d.windup + d.active + d.recovery;
        s.cooldown = d.cooldown;
        s.connected = false;
        s.launchX = a.x + TEST_VALUES.bodyWidth / 2;
        s.launchY = a.y;
        s.uses++;
    }
    if (s.ticks) {
        a.attackTicks = 0;
        const age = signatureAge(s, d);
        let dx = 0;
        if (signatureActive(s, d) && !s.connected && (d.kind === 'ram' || d.kind === 'feint'))
            dx = direction * d.speed;
        if (d.kind === 'feint' && age < 8)
            dx = -direction * 5;
        if (dx)
            a.x = side === 'player' ? Math.max(TEST_VALUES.minimumX, Math.min(other.x - TEST_VALUES.bodyWidth - 12, a.x + dx)) : Math.min(TEST_VALUES.opponentX, Math.max(other.x + TEST_VALUES.bodyWidth + 12, a.x + dx));
    }
    return s.ticks > 0;
}
export function signatureBox(match, side) {
    const s = match.signatures[side], d = signatureDefinition(match, side);
    if (!signatureActive(s, d))
        return null;
    const a = side === 'player' ? match.fighter : match.opponent, direction = side === 'player' ? 1 : -1, age = signatureAge(s, d) - d.windup;
    if (['ember', 'notice', 'pellet', 'toolbox'].includes(d.kind)) {
        const travel = Math.min(d.reach, age * d.speed), cx = s.launchX + direction * (TEST_VALUES.bodyWidth / 2 + 24 + travel);
        const y = d.kind === 'toolbox' ? Math.min(-d.height, s.launchY - 120 + age * 6) : d.kind === 'pellet' ? s.launchY - 185 + Math.sin(age / Math.max(1, d.active - 1) * Math.PI) * -70 : s.launchY + d.top;
        return { x: cx - 12, y, width: 24, height: d.height };
    }
    return { x: direction === 1 ? a.x + TEST_VALUES.bodyWidth : a.x - d.reach, y: a.y + d.top, width: d.reach, height: d.height };
}
export function resolveSignatures(match, onHit) {
    for (const side of ['player', 'opponent']) {
        if (match.phase !== 'fighting')
            return;
        const s = match.signatures[side], d = signatureDefinition(match, side), box = signatureBox(match, side);
        if (!box || s.connected)
            continue;
        const target = side === 'player' ? 'opponent' : 'player', a = actor(match, side), b = actor(match, target), h = b.crouching ? TEST_VALUES.crouchHeight : TEST_VALUES.bodyHeight;
        if (box.x + box.width < b.x || box.x > b.x + TEST_VALUES.bodyWidth || box.y + box.height <= b.y - h || box.y >= b.y)
            continue;
        s.connected = true;
        if (b.guarding && d.kind !== 'grab') {
            b.blocks++;
            b.blockFlash = 10;
            match.fighter.hitstopTicks = match.opponent.hitstopTicks = TEST_VALUES.blockstop;
            continue;
        }
        a.hits++;
        b.received++;
        a.opponentFlash = b.playerFlash = 9;
        a.opponentHitY = Math.max(b.y - h + 2, Math.min(b.y - 2, box.y + box.height / 2));
        const push = d.kind === 'notice' || d.kind === 'grab' ? 100 : 40;
        b.x = target === 'player' ? Math.max(TEST_VALUES.minimumX, b.x - push) : Math.min(TEST_VALUES.opponentX, b.x + push);
        match.fighter.hitstopTicks = match.opponent.hitstopTicks = TEST_VALUES.hitstop;
        if (onHit(target, d.damage))
            return;
    }
}
