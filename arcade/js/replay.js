export const REPLAY_TEST_VALUES = Object.freeze({ frames: 60, speed: .35, maxFrameMs: 100 });
function snapshot(m) { return { ...m, rules: { ...m.rules }, fighter: { ...m.fighter }, opponent: { ...m.opponent }, signatures: { player: { ...m.signatures.player }, opponent: { ...m.signatures.opponent } }, impacts: [] }; }
export class KnockoutReplay {
    frames = [];
    elapsed = 0;
    previous = null;
    playing = false;
    get active() { return this.playing; }
    get frame() { return this.playing ? this.frames[Math.min(this.frames.length - 1, Math.floor(this.elapsed * 60 * REPLAY_TEST_VALUES.speed / 1000))] ?? null : null; }
    record(m) { if (m.phase !== 'fighting' || this.playing)
        return; this.frames.push(snapshot(m)); if (this.frames.length > REPLAY_TEST_VALUES.frames)
        this.frames.shift(); }
    start() { this.playing = this.frames.length > 0; this.elapsed = 0; this.previous = null; }
    skip() { this.playing = false; this.previous = null; }
    clear() { this.skip(); this.frames = []; this.elapsed = 0; }
    advance(time, active) {
        if (!this.playing)
            return;
        if (!active || !Number.isFinite(time)) {
            this.previous = null;
            return;
        }
        if (this.previous !== null)
            this.elapsed += Math.max(0, Math.min(REPLAY_TEST_VALUES.maxFrameMs, time - this.previous));
        this.previous = time;
        if (this.elapsed * 60 * REPLAY_TEST_VALUES.speed / 1000 >= this.frames.length)
            this.skip();
    }
}
