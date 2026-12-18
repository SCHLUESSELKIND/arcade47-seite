export const MACHINE_TIMING = { lockMs: 350, rackMs: 450, fireMs: 800, doneMs: 1100, timeoutMs: 180000 };
export const SALVO_TIMING = { shotsMs: [0, 180, 360], totalMs: 700 };
export class MachineLoader {
    clock;
    actions;
    probe;
    phase = 'idle';
    generation = 0;
    timers = [];
    request = null;
    pending = null;
    constructor(clock, actions, probe) {
        this.clock = clock;
        this.actions = actions;
        this.probe = probe;
    }
    set(phase) { this.phase = phase; this.actions.phase(phase); }
    cue(value) { if (this.actions.visible())
        this.actions.cue(value); }
    start(url) {
        if (this.phase !== 'idle' && this.phase !== 'error')
            return false;
        this.reset();
        const generation = this.generation, request = new AbortController();
        this.request = request;
        this.set('inserting');
        let ready = false, failed = false, finished = false;
        const active = () => generation === this.generation && !request.signal.aborted;
        const later = (ms, fn) => { this.timers.push(this.clock.schedule(() => { if (active())
            fn(); }, ms)); };
        const whenVisible = (fn) => { if (this.actions.visible())
            fn();
        else
            this.pending = () => { if (active())
                fn(); }; };
        const salvo = () => {
            this.clear();
            this.set('salvo');
            for (const ms of SALVO_TIMING.shotsMs) {
                if (ms === 0)
                    this.cue('shot');
                else
                    later(ms, () => this.cue('shot'));
            }
            later(SALVO_TIMING.totalMs, () => whenVisible(() => { this.clear(); this.actions.navigate(url); }));
        };
        const leave = () => { if (!active() || !finished)
            return; if (ready)
            whenVisible(salvo);
        else if (failed) {
            this.clear();
            request.abort();
            this.set('error');
        } };
        const timeout = this.clock.schedule(() => { if (active() && !ready) {
            this.clear();
            request.abort();
            this.set('error');
        } }, MACHINE_TIMING.timeoutMs);
        this.timers.push(timeout);
        const settle = (ok) => { if (!active())
            return; ready = ok; failed = !ok; if (ok) {
            this.clock.cancel(timeout);
            this.timers = this.timers.filter(id => id !== timeout);
        } leave(); };
        void this.probe(url, request.signal).then(settle, () => settle(false));
        later(MACHINE_TIMING.lockMs, () => { this.set('locked'); this.cue('lock'); });
        later(MACHINE_TIMING.rackMs, () => { this.set('racking'); this.cue('rack'); });
        later(MACHINE_TIMING.fireMs, () => { this.set('firing'); this.cue('fire'); });
        later(MACHINE_TIMING.doneMs, () => { finished = true; leave(); });
        return true;
    }
    resume() { const step = this.pending; if (!step || !this.actions.visible())
        return; this.pending = null; step(); }
    clear() { for (const id of this.timers)
        this.clock.cancel(id); this.timers = []; }
    reset() { this.generation++; this.clear(); this.pending = null; this.request?.abort(); this.request = null; this.set('idle'); }
}
