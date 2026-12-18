import { advanceFighter, TEST_VALUES } from './core.js';
import { attackPhase, ATTACK_TEST_TIMINGS } from './combat.js';
export function stepDuel(player, opponent, command, cpuCommand, contacts, opponentContacts, onHit) {
    const separation = TEST_VALUES.bodyWidth + 12;
    advanceFighter(player, command, { minimumX: TEST_VALUES.minimumX, maximumX: opponent.x - separation, speed: TEST_VALUES.speed });
    advanceFighter(opponent, cpuCommand, { minimumX: player.x + separation, maximumX: TEST_VALUES.opponentX, speed: TEST_VALUES.speed });
    const connect = (attacker, defender, profile, target) => {
        if (attacker.attackConnected || attackPhase(attacker) !== 'extended' || attacker.attackTicks > ATTACK_TEST_TIMINGS[attacker.attackKind].impactAt)
            return false;
        const contact = profile[attacker.attackKind];
        const gap = Math.abs(defender.x - attacker.x) - TEST_VALUES.bodyWidth;
        const top = attacker.y + contact.top;
        const height = defender.crouching ? TEST_VALUES.crouchHeight : TEST_VALUES.bodyHeight;
        if (gap > contact.reach || top >= defender.y || top + contact.height <= defender.y - height)
            return false;
        attacker.attackConnected = true;
        if (defender.guarding) {
            defender.blocks += 1;
            defender.blockFlash = 10;
            player.hitstopTicks = opponent.hitstopTicks = TEST_VALUES.blockstop;
            return false;
        }
        attacker.hits += 1;
        attacker.opponentFlash = 9;
        attacker.opponentHitY = Math.max(defender.y - height + 2, Math.min(defender.y - 2, top + contact.height / 2));
        defender.received += 1;
        defender.playerFlash = 9;
        player.hitstopTicks = opponent.hitstopTicks = TEST_VALUES.hitstop;
        defender.x = target === 'player' ? Math.max(TEST_VALUES.minimumX, defender.x - TEST_VALUES.receivedPush) : Math.min(TEST_VALUES.opponentX, defender.x + TEST_VALUES.receivedPush);
        return onHit(target, attacker.attackKind);
    };
    if (connect(player, opponent, contacts, 'opponent'))
        return;
    connect(opponent, player, opponentContacts, 'player');
}
