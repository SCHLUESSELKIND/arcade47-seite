import { NEUTRAL_COMMAND, TEST_VALUES } from './core.js';
export const CPU_TEST_VALUES = Object.freeze({
    seed: 1337, reactionTicks: 24, decisionInterval: 6, historySize: 40,
    attackCooldown: 72, guardTicks: 24, guardCooldown: 72, errorPercent: 30,
});
export const DIFFICULTIES = ['kirmesboxer', 'hooligan', 'auftragskiller'];
export const DIFFICULTY_LABELS = { kirmesboxer: 'Kirmesboxer', hooligan: 'Hooligan', auftragskiller: 'Auftragskiller' };
export const CPU_PROFILES = {
    kirmesboxer: CPU_TEST_VALUES,
    hooligan: { reactionTicks: 12, decisionInterval: 4, attackCooldown: 48, guardTicks: 20, guardCooldown: 50, errorPercent: 15 },
    auftragskiller: { reactionTicks: 6, decisionInterval: 2, attackCooldown: 28, guardTicks: 16, guardCooldown: 35, errorPercent: 3 },
};
export const CPU_DISTANCE_BIAS = { mandy: -5, kevin: 0, andi: -10, dennis: 15, karla: 20, ronnie: 10, ali: 5, bernd: -15, brudi: -10, karlo: 25 };
export function isDifficulty(value) { return DIFFICULTIES.some(id => id === value); }
export function createCpu(seed = CPU_TEST_VALUES.seed, difficulty = 'kirmesboxer', character = 'kevin') {
    return { difficulty, character, nextSignature: 180, tick: 0, seed: seed >>> 0 || 1, history: [], nextAttack: 0, guardUntil: 0, nextGuard: 0,
        held: NEUTRAL_COMMAND, decisions: 0, observedTick: null, decisionTick: null, action: 'warten' };
}
export function visibleFighter(fighter) {
    return { x: fighter.x, y: fighter.y, crouching: fighter.crouching, guarding: fighter.guarding,
        attackTicks: fighter.attackTicks, attackKind: fighter.attackKind };
}
function random(cpu) {
    let value = cpu.seed;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    cpu.seed = value >>> 0;
    return cpu.seed % 100;
}
export function cpuCommand(cpu, player, opponent, contacts) {
    const profile = CPU_PROFILES[cpu.difficulty];
    cpu.tick += 1;
    cpu.history.push({ tick: cpu.tick, player: { ...player }, opponent: { ...opponent } });
    if (cpu.history.length > CPU_TEST_VALUES.historySize)
        cpu.history.shift();
    if (cpu.tick <= profile.reactionTicks)
        return NEUTRAL_COMMAND;
    const target = Math.max(12, Math.min(contacts.punch.reach, contacts.kick.reach) - 10 + CPU_DISTANCE_BIAS[cpu.character]);
    const held = { ...cpu.held, attack: false, kick: false, signature: false };
    if (cpu.tick % profile.decisionInterval !== 0) {
        const last = cpu.history.find(frame => frame.tick === cpu.observedTick);
        if (last) {
            const gap = opponent.x - last.player.x - TEST_VALUES.bodyWidth;
            if ((held.axis === -1 && gap <= target) || (held.axis === 1 && gap >= target))
                return { ...held, axis: 0 };
        }
        return held;
    }
    const observed = cpu.history.find(frame => frame.tick === cpu.tick - profile.reactionTicks);
    if (!observed)
        return NEUTRAL_COMMAND;
    cpu.observedTick = observed.tick;
    cpu.decisionTick = cpu.tick;
    cpu.decisions += 1;
    const gap = opponent.x - observed.player.x - TEST_VALUES.bodyWidth;
    let command = NEUTRAL_COMMAND;
    if (cpu.tick < cpu.guardUntil) {
        cpu.action = 'decken';
        command = { ...NEUTRAL_COMMAND, guard: true };
    }
    else if (random(cpu) < profile.errorPercent) {
        cpu.action = 'zögern';
    }
    else if (gap > target + 10) {
        cpu.action = 'annähern';
        command = { ...NEUTRAL_COMMAND, axis: -1 };
    }
    else if (gap < target - 15 && random(cpu) < 30) {
        cpu.action = 'zurückweichen';
        command = { ...NEUTRAL_COMMAND, axis: 1 };
    }
    else if (cpu.tick >= cpu.nextGuard && (observed.player.attackTicks > 0 || observed.player.y < 0 || random(cpu) < 25)) {
        cpu.action = 'decken';
        cpu.guardUntil = cpu.tick + profile.guardTicks;
        cpu.nextGuard = cpu.tick + profile.guardCooldown;
        command = { ...NEUTRAL_COMMAND, guard: true };
    }
    else if (cpu.difficulty !== 'kirmesboxer' && cpu.tick >= cpu.nextSignature && gap < 260 && opponent.attackTicks === 0) {
        cpu.nextSignature = cpu.tick + 420;
        cpu.action = 'schlagen';
        command = { ...NEUTRAL_COMMAND, signature: true };
    }
    else if (cpu.tick >= cpu.nextAttack && opponent.attackTicks === 0) {
        const kick = random(cpu) < 50;
        cpu.action = kick ? 'treten' : 'schlagen';
        cpu.nextAttack = cpu.tick + profile.attackCooldown;
        command = { ...NEUTRAL_COMMAND, kick, attack: !kick, crouch: !kick && random(cpu) < 25 };
    }
    else {
        cpu.action = 'warten';
    }
    cpu.held = { ...command, attack: false, kick: false, signature: false };
    return command;
}
