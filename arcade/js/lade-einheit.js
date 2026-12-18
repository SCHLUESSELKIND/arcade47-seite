import { SALVO_TIMING } from './machine-loader.js';
export const LADE_TIMING = { einfahrenMs: 620, anlageMs: 198, rastMs: 180, auswerfenMs: 360, timeoutMs: 180000 };
export class LadeEinheit {
    clock;
    actions;
    probe;
    phase = 'bereit';
    lauf = 0;
    timers = [];
    request = null;
    url = '';
    pending = null;
    fertig = null;
    constructor(clock, actions, probe) {
        this.clock = clock;
        this.actions = actions;
        this.probe = probe;
    }
    set(phase) { this.phase = phase; this.actions.phase(phase); }
    cue(value) { if (this.actions.visible())
        this.actions.cue(value); }
    later(ms, fn) { const lauf = this.lauf; this.timers.push(this.clock.schedule(() => { if (lauf === this.lauf)
        fn(); }, ms)); }
    clear() { for (const id of this.timers)
        this.clock.cancel(id); this.timers = []; }
    stop() { this.lauf++; this.clear(); this.pending = null; this.request?.abort(); this.request = null; }
    einstecken(url, { spielbar, reduziert, anlegen = false }) {
        if (this.phase !== 'bereit')
            return false;
        this.stop();
        this.url = url;
        const einrasten = () => {
            this.set('eingesteckt');
            this.cue('lock');
            if (!spielbar)
                return;
            let ergebnis = null, gerastet = false;
            this.laden(ok => { ergebnis = ok; if (gerastet)
                this.ende(ok); });
            this.later(LADE_TIMING.rastMs, () => { gerastet = true; if (ergebnis === null)
                this.set('laedt');
            else
                this.ende(ergebnis); });
        };
        if (reduziert) {
            if (anlegen)
                this.cue('plastic');
            einrasten();
            return true;
        }
        this.set('einfahren');
        if (anlegen)
            this.later(LADE_TIMING.anlageMs, () => this.cue('plastic'));
        this.later(LADE_TIMING.einfahrenMs, einrasten);
        return true;
    }
    laden(fertig) {
        const lauf = this.lauf, request = new AbortController();
        this.request = request;
        const aktiv = () => lauf === this.lauf && !request.signal.aborted;
        let erledigt = false;
        const timeout = this.clock.schedule(() => { if (aktiv() && !erledigt) {
            erledigt = true;
            fertig(false);
        } }, LADE_TIMING.timeoutMs);
        this.timers.push(timeout);
        const settle = (ok) => { if (!aktiv() || erledigt)
            return; erledigt = true; this.clock.cancel(timeout); this.timers = this.timers.filter(id => id !== timeout); fertig(ok); };
        this.actions.fortschritt(0);
        void this.probe(this.url, request.signal, percent => { if (aktiv() && !erledigt)
            this.actions.fortschritt(percent); }).then(settle, () => settle(false));
    }
    ende(ok) {
        if (ok) {
            this.request = null;
            this.actions.fortschritt(100);
            this.set('geladen');
            this.cue('rack');
            return;
        }
        this.request?.abort();
        this.request = null;
        this.set('fehler');
    }
    nachladen() {
        if (this.phase !== 'eingesteckt' || this.request)
            return false;
        this.stop();
        this.set('laedt');
        this.laden(ok => this.ende(ok));
        return true;
    }
    nochmal() {
        if (this.phase !== 'fehler')
            return false;
        this.stop();
        this.set('laedt');
        this.laden(ok => this.ende(ok));
        return true;
    }
    start() {
        if (this.phase !== 'geladen' || !this.actions.visible())
            return false;
        this.stop();
        this.set('salve');
        const url = this.url;
        for (const ms of SALVO_TIMING.shotsMs) {
            if (ms === 0)
                this.cue('shot');
            else
                this.later(ms, () => this.cue('shot'));
        }
        this.later(SALVO_TIMING.totalMs, () => {
            const weiter = () => { this.clear(); this.set('start'); this.actions.navigate(url); };
            if (this.actions.visible())
                weiter();
            else {
                const lauf = this.lauf;
                this.pending = () => { if (lauf === this.lauf)
                    weiter(); };
            }
        });
        return true;
    }
    auswerfen(fertig, reduziert = false) {
        if (this.phase === 'start')
            return false;
        if (this.phase === 'bereit') {
            fertig?.();
            return false;
        }
        this.fertig = fertig ?? null;
        if (this.phase === 'auswerfen')
            return true;
        this.stop();
        this.cue('plastic');
        const raus = () => { this.set('bereit'); const done = this.fertig; this.fertig = null; done?.(); };
        if (reduziert) {
            raus();
            return true;
        }
        this.set('auswerfen');
        this.later(LADE_TIMING.auswerfenMs, raus);
        return true;
    }
    resume() { const step = this.pending; if (!step || !this.actions.visible())
        return; this.pending = null; step(); }
    reset() { this.stop(); this.fertig = null; this.set('bereit'); }
}
