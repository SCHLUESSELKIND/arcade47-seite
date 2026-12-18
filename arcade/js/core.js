import { ATTACK_TEST_TIMINGS, attackPhase } from './combat.js';
export const TEST_VALUES = Object.freeze({
    width: 1600, height: 900, tickRate: 60, speed: 7,
    startX: 580, opponentX: 1080, bodyWidth: 112, bodyHeight: 224,
    minimumX: 430, attackReach: 115, attackDuration: ATTACK_TEST_TIMINGS.punch.duration, impactAt: ATTACK_TEST_TIMINGS.punch.impactAt,
    pulsePeriod: 180, pulseAt: 120, pulseReach: 125, pulseTop: -210, pulseHeight: 20,
    crouchHeight: 186, jumpVelocity: -30, gravity: 2,
    hitstop: 4, blockstop: 2, receivedPush: 28,
});
export const NEUTRAL_COMMAND = Object.freeze({ axis: 0, attack: false, kick: false, guard: false, jump: false, crouch: false });
export function createState() {
    return { tick: 0, x: TEST_VALUES.startX, y: 0, velocityY: 0, crouching: false, jumps: 0,
        attackTicks: 0, attackKind: 'punch', attackConnected: false, guarding: false, hitstopTicks: 0, blockFlash: 0,
        hits: 0, blocks: 0, received: 0, opponentFlash: 0, opponentHitY: -160, playerFlash: 0, pulseFlash: 0 };
}
export const DEFAULT_ATTACK_CONTACTS = Object.freeze({
    punch: { reach: TEST_VALUES.attackReach, top: -160, height: 26 },
    lowPunch: { reach: TEST_VALUES.attackReach, top: -80, height: 26 },
    kick: { reach: TEST_VALUES.attackReach, top: -150, height: 26 },
    airKick: { reach: TEST_VALUES.attackReach, top: -80, height: 26 },
});
export function advanceFighter(state, command, movement = { minimumX: TEST_VALUES.minimumX, maximumX: TEST_VALUES.opponentX - TEST_VALUES.bodyWidth - 12, speed: TEST_VALUES.speed }) {
    state.tick += 1;
    state.blockFlash = Math.max(0, state.blockFlash - 1);
    state.opponentFlash = Math.max(0, state.opponentFlash - 1);
    state.playerFlash = Math.max(0, state.playerFlash - 1);
    state.pulseFlash = Math.max(0, state.pulseFlash - 1);
    state.attackTicks = Math.max(0, state.attackTicks - 1);
    const grounded = state.y === 0;
    state.crouching = grounded && (state.attackTicks > 0 ? state.attackKind === 'lowPunch' : command.crouch);
    state.guarding = command.guard && state.attackTicks === 0 && grounded;
    if (command.jump && grounded && !state.crouching && !state.guarding && state.attackTicks === 0) {
        state.velocityY = TEST_VALUES.jumpVelocity;
        state.jumps += 1;
    }
    if (state.attackTicks === 0 && !state.guarding) {
        if (!state.crouching) {
            state.x = Math.max(movement.minimumX, Math.min(movement.maximumX, state.x + command.axis * movement.speed));
        }
        if (command.attack || command.kick) {
            state.attackKind = command.attack ? (state.crouching ? 'lowPunch' : 'punch') :
                (state.y < 0 || state.velocityY < 0 ? 'airKick' : 'kick');
            state.attackTicks = ATTACK_TEST_TIMINGS[state.attackKind].duration;
            state.attackConnected = false;
        }
    }
    if (state.attackTicks > 0 && (state.attackKind === 'kick' || state.attackKind === 'airKick'))
        state.crouching = false;
    if (state.y < 0 || state.velocityY < 0) {
        state.y += state.velocityY;
        state.velocityY += TEST_VALUES.gravity;
        if (state.y >= 0) {
            state.y = 0;
            state.velocityY = 0;
            if (state.attackKind === 'airKick')
                state.attackTicks = 0;
        }
        state.crouching = false;
    }
}
export function step(state, command, contacts = DEFAULT_ATTACK_CONTACTS, opponentContact = { reach: TEST_VALUES.pulseReach, top: TEST_VALUES.pulseTop, height: TEST_VALUES.pulseHeight }, onHit) {
    if (state.hitstopTicks > 0) {
        state.hitstopTicks -= 1;
        return;
    }
    advanceFighter(state, command);
    const gap = TEST_VALUES.opponentX - (state.x + TEST_VALUES.bodyWidth);
    const contact = contacts[state.attackKind];
    const contactTop = state.y + contact.top;
    const overlaps = contactTop < 0 && contactTop + contact.height > -TEST_VALUES.bodyHeight;
    if (!state.attackConnected && attackPhase(state) === 'extended' && state.attackTicks <= ATTACK_TEST_TIMINGS[state.attackKind].impactAt && gap <= contact.reach && overlaps) {
        state.attackConnected = true;
        state.hits += 1;
        state.opponentFlash = 9;
        state.opponentHitY = Math.max(-TEST_VALUES.bodyHeight + 2, Math.min(-2, contactTop + contact.height / 2));
        state.hitstopTicks = TEST_VALUES.hitstop;
        if (onHit?.('opponent', state.attackKind))
            return;
    }
    if (state.tick % TEST_VALUES.pulsePeriod === TEST_VALUES.pulseAt) {
        state.pulseFlash = 10;
        const playerTop = state.y - (state.crouching ? TEST_VALUES.crouchHeight : TEST_VALUES.bodyHeight);
        const pulseOverlaps = playerTop < opponentContact.top + opponentContact.height && state.y > opponentContact.top;
        if (gap <= opponentContact.reach && pulseOverlaps) {
            if (state.guarding) {
                state.blocks += 1;
                state.blockFlash = 10;
                state.hitstopTicks = Math.max(state.hitstopTicks, TEST_VALUES.blockstop);
            }
            else {
                state.received += 1;
                state.playerFlash = 9;
                state.hitstopTicks = Math.max(state.hitstopTicks, TEST_VALUES.hitstop);
                state.x = Math.max(TEST_VALUES.minimumX, state.x - TEST_VALUES.receivedPush);
                onHit?.('player', 'punch');
            }
        }
    }
}
