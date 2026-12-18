export const ATTACK_TEST_TIMINGS = Object.freeze({
    punch: { duration: 18, impactAt: 14 }, lowPunch: { duration: 18, impactAt: 14 },
    kick: { duration: 22, impactAt: 16 }, airKick: { duration: 22, impactAt: 16 },
});
export const ATTACK_LABELS = Object.freeze({ punch: 'SCHLAG', lowPunch: 'TIEFSCHLAG', kick: 'TRITT', airKick: 'LUFTTRITT' });
export function attackPhase(state) {
    if (state.attackTicks <= 0)
        return 'idle';
    const timing = ATTACK_TEST_TIMINGS[state.attackKind];
    if (state.attackTicks > timing.impactAt + 1)
        return 'windup';
    return state.attackTicks >= timing.impactAt - 4 ? 'extended' : 'recovery';
}
