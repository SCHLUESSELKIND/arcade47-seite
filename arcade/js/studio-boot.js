export const STUDIO_BOOT_TIMING = { insertMs: 650, totalMs: 2260 };
export class StudioBoot {
    sound;
    clock;
    changed;
    finished;
    duration;
    phase = 'idle';
    timers = [];
    constructor(sound, clock, changed, finished, duration = STUDIO_BOOT_TIMING.totalMs) {
        this.sound = sound;
        this.clock = clock;
        this.changed = changed;
        this.finished = finished;
        this.duration = duration;
    }
    start(withSound) {
        if (this.phase !== 'idle')
            return;
        this.phase = 'inserting';
        this.changed(this.phase);
        this.timers.push(this.clock.schedule(() => {
            if (this.phase === 'inserting') {
                this.phase = 'loading';
                this.changed(this.phase);
            }
        }, Math.min(STUDIO_BOOT_TIMING.insertMs, this.duration)));
        this.timers.push(this.clock.schedule(() => this.skip(), this.duration));
        if (withSound) {
            try {
                const playing = this.sound.play();
                if (playing)
                    void playing.catch(() => { });
            }
            catch { }
        }
    }
    skip() {
        if (this.phase === 'done')
            return;
        for (const timer of this.timers)
            this.clock.cancel(timer);
        this.timers = [];
        try {
            this.sound.stop();
        }
        catch { }
        this.phase = 'done';
        this.changed(this.phase);
        this.finished();
    }
}
export const STUDIO_INTRO_TIMING = { revealMs: 900, hintMs: 600, shotMs: 300, timeoutMs: 3500 };
export class StudioIntro {
    clock;
    actions;
    reduced;
    gate;
    phase = 'idle';
    timers = [];
    constructor(clock, actions, reduced = false, gate = false) {
        this.clock = clock;
        this.actions = actions;
        this.reduced = reduced;
        this.gate = gate;
    }
    set(phase) { this.phase = phase; this.actions.phase(phase); }
    later(ms, fn) { this.timers.push(this.clock.schedule(fn, ms)); }
    clear() { for (const timer of this.timers)
        this.clock.cancel(timer); this.timers = []; }
    end(reason) { if (this.phase === 'done')
        return; this.clear(); this.set('done'); this.actions.finished(reason); }
    start() {
        if (this.phase !== 'idle')
            return;
        this.set('reveal');
        if (this.reduced)
            this.set('hint');
        else
            this.later(STUDIO_INTRO_TIMING.hintMs, () => { if (this.phase === 'reveal')
                this.set('hint'); });
        if (!this.gate)
            this.later(STUDIO_INTRO_TIMING.timeoutMs, () => this.end('timeout'));
    }
    gesture() {
        if (this.phase !== 'reveal' && this.phase !== 'hint')
            return;
        this.clear();
        this.set('shot');
        this.actions.shot();
        this.later(STUDIO_INTRO_TIMING.shotMs, () => this.end('gesture'));
    }
    skip() { if (this.phase !== 'idle' && !this.gate)
        this.end('skip'); }
    hidden() { if (this.phase !== 'idle' && !this.gate)
        this.end('hidden'); }
}
