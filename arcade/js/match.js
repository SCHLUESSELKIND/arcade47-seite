import { createState, step, TEST_VALUES, DEFAULT_ATTACK_CONTACTS } from './core.js';
import { createCpu, cpuCommand, visibleFighter, CPU_TEST_VALUES } from './cpu.js';
import { createSignature, prepareSignature, resolveSignatures } from './signatures.js';
import { stepDuel } from './duel.js';
import { DAMAGE_TEST_VALUES } from './damage.js';
export const MATCH_TEST_VALUES = Object.freeze({
    health: 100, winsNeeded: 2, maxRounds: 3, roundSeconds: 90,
    damage: Object.freeze({ punch: 1, lowPunch: 1, kick: 1, airKick: 2 }),
});
export const DEFAULT_MATCH_RULES = { rounds: 3, difficulty: 'kirmesboxer', tournament: false, player: 'mandy', opponent: 'kevin' };
export function createMatch(mode = 'cpu', options = {}) {
    const rules = { ...DEFAULT_MATCH_RULES, ...options };
    return { rules, signatures: { player: createSignature(), opponent: createSignature() }, suddenDeath: false, fighter: createState(), opponent: { ...createState(), x: TEST_VALUES.opponentX }, mode, cpu: createCpu(CPU_TEST_VALUES.seed, rules.difficulty, rules.opponent), phase: 'fighting', round: 1,
        playerHealth: MATCH_TEST_VALUES.health, opponentHealth: MATCH_TEST_VALUES.health,
        playerWins: 0, opponentWins: 0, winner: null, roundWinner: null, endReason: null,
        remainingTicks: MATCH_TEST_VALUES.roundSeconds * TEST_VALUES.tickRate, draws: 0, impacts: [] };
}
function finishRound(match, winner, reason) {
    match.roundWinner = winner;
    match.endReason = reason;
    if (winner === 'player')
        match.playerWins += 1;
    else if (winner === 'opponent')
        match.opponentWins += 1;
    else
        match.draws += 1;
    const finished = match.playerWins >= (match.rules.rounds === 1 ? 1 : 2) || match.opponentWins >= (match.rules.rounds === 1 ? 1 : 2) || match.round >= match.rules.rounds;
    match.phase = finished ? 'matchOver' : 'roundOver';
    match.winner = finished ? match.playerWins === match.opponentWins ? null : match.playerWins > match.opponentWins ? 'player' : 'opponent' : winner;
    for (const fighter of [match.fighter, match.opponent]) {
        fighter.attackTicks = 0;
        fighter.hitstopTicks = 0;
        fighter.guarding = false;
        fighter.crouching = false;
        fighter.y = 0;
        fighter.velocityY = 0;
        fighter.playerFlash = 0;
        fighter.opponentFlash = 0;
        fighter.blockFlash = 0;
    }
}
export function remainingSeconds(match) { return Math.ceil(match.remainingTicks / TEST_VALUES.tickRate); }
function finishTimeout(match) {
    if (match.rules.tournament && match.playerHealth === match.opponentHealth) {
        match.suddenDeath = true;
        return;
    }
    const winner = match.playerHealth === match.opponentHealth ? null : match.playerHealth > match.opponentHealth ? 'player' : 'opponent';
    finishRound(match, winner, 'timeout');
}
export function stepMatch(match, command, contacts, opponentContact, terminalFrame) {
    if (match.phase !== 'fighting')
        return;
    match.remainingTicks = Math.max(0, match.remainingTicks - 1);
    if (match.mode === 'cpu' && match.fighter.hitstopTicks > 0) {
        match.fighter.hitstopTicks -= 1;
        match.opponent.hitstopTicks = match.fighter.hitstopTicks;
        if (match.remainingTicks === 0 && !match.suddenDeath)
            finishTimeout(match);
        return;
    }
    const hit = (target, kind, damage = MATCH_TEST_VALUES.damage[kind]) => {
        const defender = target === 'player' ? match.fighter : match.opponent;
        const attacker = target === 'player' ? match.opponent : match.fighter;
        match.impacts.push({ target, remainingTicks: match.remainingTicks,
            x: defender.x + TEST_VALUES.bodyWidth / 2, y: attacker.opponentHitY });
        if (match.impacts.length > DAMAGE_TEST_VALUES.maxImpacts)
            match.impacts.shift();
        const health = target === 'player' ? 'playerHealth' : 'opponentHealth';
        match[health] = Math.max(0, match[health] - damage);
        if (match.suddenDeath) {
            finishRound(match, target === 'player' ? 'opponent' : 'player', 'suddenDeath');
            return true;
        }
        if (match[health] > 0)
            return false;
        const winner = target === 'player' ? 'opponent' : 'player';
        terminalFrame?.(match);
        finishRound(match, winner, 'ko');
        return true;
    };
    if (match.mode === 'fixture') {
        step(match.fighter, command, contacts, 'punch' in opponentContact ? opponentContact.punch : opponentContact, hit);
    }
    else {
        const opponentContacts = 'punch' in opponentContact ? opponentContact : { ...DEFAULT_ATTACK_CONTACTS, punch: opponentContact };
        const cpuInput = cpuCommand(match.cpu, visibleFighter(match.fighter), visibleFighter(match.opponent), opponentContacts);
        const playerBusy = prepareSignature(match, 'player', command.signature === true);
        const cpuBusy = prepareSignature(match, 'opponent', cpuInput.signature === true);
        const neutral = { axis: 0, attack: false, kick: false, guard: false, jump: false, crouch: false };
        stepDuel(match.fighter, match.opponent, playerBusy ? neutral : command, cpuBusy ? neutral : cpuInput, contacts, opponentContacts, hit);
        resolveSignatures(match, (target, damage) => hit(target, 'punch', damage));
    }
    if (match.phase === 'fighting' && match.remainingTicks === 0 && !match.suddenDeath)
        finishTimeout(match);
}
export function nextRound(match) {
    if (match.phase !== 'roundOver')
        return false;
    match.fighter = createState();
    match.round += 1;
    match.opponent = { ...createState(), x: TEST_VALUES.opponentX };
    match.cpu = createCpu(CPU_TEST_VALUES.seed + match.round - 1, match.rules.difficulty, match.rules.opponent);
    match.playerHealth = MATCH_TEST_VALUES.health;
    match.opponentHealth = MATCH_TEST_VALUES.health;
    match.signatures = { player: createSignature(), opponent: createSignature() };
    match.impacts = [];
    match.suddenDeath = false;
    match.winner = null;
    match.roundWinner = null;
    match.endReason = null;
    match.phase = 'fighting';
    match.remainingTicks = MATCH_TEST_VALUES.roundSeconds * TEST_VALUES.tickRate;
    return true;
}
