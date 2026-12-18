const TWO_PI = Math.PI * 2;
const noise = () => Math.random() * 2 - 1;
function lockSample(t) {
    const hit = (start, gain, hz, ring) => { const u = t - start; return u < 0 ? 0 : noise() * gain * Math.exp(-u * 90) + Math.sin(u * TWO_PI * hz) * ring * Math.exp(-u * 48); };
    return (hit(0, .5, 1240, .34) + hit(.05, .42, 880, .3)) * .55;
}
function rackSample(t) {
    if (t < .11)
        return (noise() * .42 + Math.sin(t * TWO_PI * 92) * .18 + Math.sin(t * TWO_PI * 640) * .12 * Math.exp(-t * 30)) * Math.exp(-t * 9) * .52;
    if (t < .17) {
        const u = t - .11;
        return Math.sin(u * TWO_PI * 1150) * .08 * Math.exp(-u * 120) * .52;
    }
    const u = t - .17;
    return (noise() * .58 * Math.exp(-u * 55) + Math.sin(u * TWO_PI * 980) * .38 * Math.exp(-u * 70)) * .52;
}
function fireSample(t) { return (noise() * .45 + Math.sin(t * TWO_PI * 810) * .22 * Math.exp(-t * 65)) * Math.exp(-t * 40) * .52; }
function plasticSample(t) { return (noise() * .45 + Math.sin(t * TWO_PI * 1570) * .22 * Math.exp(-t * 65)) * Math.exp(-t * 65) * .17; }
const MECHANIC = { lock: { seconds: .16, sample: lockSample, filter: 'highpass', hz: 220 }, rack: { seconds: .27, sample: rackSample, filter: 'highpass', hz: 220 }, fire: { seconds: .14, sample: fireSample, filter: 'lowpass', hz: 1900 }, plastic: { seconds: .045, sample: plasticSample, filter: 'highpass', hz: 750 } };
export class MachineSound {
    random;
    context = null;
    enabled = false;
    active = new Set();
    constructor(random = Math.random) {
        this.random = random;
    }
    unlock() {
        try {
            this.context ??= new AudioContext();
            return this.context.resume().then(() => { this.enabled = true; }, () => { });
        }
        catch {
            return Promise.resolve();
        }
    }
    play(cue) {
        const context = this.context;
        if (!context || !this.enabled || context.state !== 'running')
            return;
        if (cue === 'shot') {
            this.shot(context);
            return;
        }
        const spec = MECHANIC[cue];
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * spec.seconds), context.sampleRate), data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++)
            data[i] = spec.sample(i / context.sampleRate);
        const source = context.createBufferSource(), filter = context.createBiquadFilter();
        source.buffer = buffer;
        filter.type = spec.filter;
        filter.frequency.value = spec.hz;
        source.connect(filter);
        filter.connect(context.destination);
        this.active.add(source);
        source.onended = () => { this.active.delete(source); source.disconnect(); filter.disconnect(); };
        source.start();
    }
    shot(context) {
        const variation = .9 + this.random() * .2, now = context.currentTime, duration = .14 * variation;
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate), data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            const t = i / context.sampleRate;
            data[i] = noise() * Math.exp(-t * (34 / variation));
        }
        const burst = context.createBufferSource(), sweep = context.createBiquadFilter(), crack = context.createGain();
        burst.buffer = buffer;
        sweep.type = 'lowpass';
        sweep.Q.value = .8;
        sweep.frequency.setValueAtTime(5600 * variation, now);
        sweep.frequency.exponentialRampToValueAtTime(320, now + duration);
        crack.gain.setValueAtTime(.95, now);
        crack.gain.exponentialRampToValueAtTime(.001, now + duration);
        burst.connect(sweep);
        sweep.connect(crack);
        crack.connect(context.destination);
        burst.start(now);
        burst.stop(now + duration);
        const thump = context.createOscillator(), body = context.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(160 * variation, now);
        thump.frequency.exponentialRampToValueAtTime(40, now + .11);
        body.gain.setValueAtTime(.85 * variation, now);
        body.gain.exponentialRampToValueAtTime(.001, now + .13);
        thump.connect(body);
        body.connect(context.destination);
        thump.start(now);
        thump.stop(now + .14);
        this.active.add(burst);
        this.active.add(thump);
        burst.onended = () => { this.active.delete(burst); burst.disconnect(); sweep.disconnect(); crack.disconnect(); };
        thump.onended = () => { this.active.delete(thump); thump.disconnect(); body.disconnect(); };
    }
    stop() {
        this.enabled = false;
        for (const source of this.active) {
            try {
                source.stop();
            }
            catch { }
        }
        this.active.clear();
        void this.context?.suspend().catch(() => { });
    }
}
