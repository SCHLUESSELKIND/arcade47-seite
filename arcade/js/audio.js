import { assetUrl } from './asset-url.js';
import { AUDIO_TEST_VALUES, EFFECT_IDS, musicUrl, MENU_MUSIC_URL } from './media.js';
export class GameAudio {
    context = null;
    master = null;
    effectsBus = null;
    effects = new Map();
    activeEffects = new Set();
    music = null;
    musicBuffer = null;
    musicKey = '';
    restartMusic = false;
    offset = 0;
    loading = null;
    previous = null;
    revision = 0;
    enablingRevision = 0;
    on = false;
    label = 'Sound aus';
    get enabled() { return this.on; }
    get status() { return this.label; }
    async enable() {
        if (this.on) {
            await this.wake();
            return;
        }
        const revision = ++this.enablingRevision;
        this.context ??= new AudioContext();
        if (!this.master) {
            this.master = this.context.createDynamicsCompressor();
            this.master.connect(this.context.destination);
            this.master.threshold.value = AUDIO_TEST_VALUES.compressorThreshold;
            this.master.knee.value = AUDIO_TEST_VALUES.compressorKnee;
            this.master.ratio.value = AUDIO_TEST_VALUES.compressorRatio;
            this.master.attack.value = AUDIO_TEST_VALUES.compressorAttack;
            this.master.release.value = AUDIO_TEST_VALUES.compressorRelease;
            this.effectsBus = this.context.createGain();
            this.effectsBus.gain.value = AUDIO_TEST_VALUES.effectsGain;
            this.effectsBus.connect(this.master);
        }
        this.on = true;
        this.label = 'Sound lädt';
        this.previous = null;
        try {
            await this.context.resume();
            await Promise.all(EFFECT_IDS.map(async (id) => {
                if (this.effects.has(id))
                    return;
                const response = await fetch(assetUrl(`/audio/${id}.wav`));
                if (!response.ok)
                    throw new Error('Sounddatei fehlt');
                const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
                this.effects.set(id, buffer);
            }));
            if (this.on && revision === this.enablingRevision && this.label === 'Sound lädt')
                this.label = 'Sound an';
        }
        catch {
            if (revision === this.enablingRevision) {
                this.disable();
                this.label = 'Sound konnte nicht geladen werden. Erneut einschalten.';
            }
        }
    }
    async wake() {
        if (!this.on || !this.context)
            return;
        try {
            if (this.context.state !== 'running')
                await this.context.resume();
            if (!this.on)
                return;
            if (this.label.startsWith('Musik konnte')) {
                this.restartMusic = true;
                this.label = 'Sound an';
            }
        }
        catch {
            if (this.on)
                this.label = 'Audio pausiert. Zum Fortsetzen eine Spieltaste antippen.';
        }
    }
    disable() {
        this.on = false;
        this.label = 'Sound aus';
        this.revision += 1;
        this.enablingRevision += 1;
        this.loading?.abort();
        this.loading = null;
        this.stopMusic();
        this.stopEffects();
        this.previous = null;
    }
    stopEffects() { for (const source of this.activeEffects)
        source.stop(); this.activeEffects.clear(); }
    play(id) {
        const buffer = this.effects.get(id);
        if (!this.on || !this.context || !this.effectsBus || !buffer)
            return;
        if (this.activeEffects.size >= AUDIO_TEST_VALUES.maxEffects)
            return;
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.effectsBus);
        this.activeEffects.add(source);
        source.onended = () => { this.activeEffects.delete(source); source.disconnect(); };
        source.start();
    }
    stopMusic() {
        if (!this.music || !this.context)
            return;
        const { source, gain, started, offset } = this.music;
        this.offset = this.musicBuffer ? (offset + this.context.currentTime - started) % this.musicBuffer.duration : 0;
        gain.gain.cancelAndHoldAtTime(this.context.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.context.currentTime + AUDIO_TEST_VALUES.fadeSeconds);
        source.stop(this.context.currentTime + AUDIO_TEST_VALUES.fadeSeconds + .01);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        this.music = null;
    }
    startMusic() {
        if (!this.on || !this.context || !this.master || !this.musicBuffer || this.music)
            return;
        const source = this.context.createBufferSource(), gain = this.context.createGain();
        source.buffer = this.musicBuffer;
        source.loop = true;
        source.connect(gain);
        gain.connect(this.master);
        gain.gain.setValueAtTime(0, this.context.currentTime);
        gain.gain.linearRampToValueAtTime(AUDIO_TEST_VALUES.musicGain, this.context.currentTime + AUDIO_TEST_VALUES.fadeSeconds);
        source.start(0, this.offset);
        this.music = { source, gain, started: this.context.currentTime, offset: this.offset };
    }
    sync(match, paused, stage) {
        if (!this.on || !this.context)
            return;
        const now = { match, round: match.round, hits: match.fighter.hits, received: match.fighter.received,
            blocks: match.fighter.blocks, cpuBlocks: match.opponent.blocks, phase: match.phase };
        const before = this.previous;
        const reset = !before || before.match !== match || before.round !== now.round;
        this.previous = now;
        if (reset) {
            this.stopEffects();
            this.restartMusic = true;
        }
        if (paused) {
            this.stopMusic();
            this.stopEffects();
            return;
        }
        if (!reset && before) {
            if (now.hits > before.hits)
                this.play(match.fighter.attackKind === 'kick' || match.fighter.attackKind === 'airKick' ? 'hit-heavy' : 'hit-light');
            if (now.received > before.received)
                this.play(match.opponent.attackKind === 'kick' || match.opponent.attackKind === 'airKick' ? 'hit-heavy' : 'hit-light');
            if (now.blocks > before.blocks || now.cpuBlocks > before.cpuBlocks)
                this.play('block');
            if (before.phase === 'fighting' && now.phase !== 'fighting' && match.endReason === 'ko')
                this.play('ko');
        }
        if (match.phase !== 'fighting') {
            this.stopMusic();
            return;
        }
        this.syncMusic(musicUrl(stage, match.round));
    }
    syncMenu(active) {
        if (!this.on || !this.context)
            return;
        this.previous = null;
        this.stopEffects();
        if (!active) {
            this.stopMusic();
            return;
        }
        this.syncMusic(MENU_MUSIC_URL);
    }
    suspend() { this.stopMusic(); this.stopEffects(); }
    syncMusic(key) {
        if (key !== this.musicKey || this.restartMusic) {
            this.restartMusic = false;
            this.stopMusic();
            this.offset = 0;
            this.musicBuffer = null;
            this.musicKey = key;
            this.loading?.abort();
            const loading = new AbortController();
            this.loading = loading;
            const revision = ++this.revision;
            void (async () => {
                try {
                    const response = await fetch(assetUrl(key), { signal: loading.signal });
                    if (!response.ok)
                        throw new Error('Musikdatei fehlt');
                    const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
                    if (revision !== this.revision || !this.on)
                        return;
                    this.musicBuffer = buffer;
                    this.loading = null;
                }
                catch {
                    if (!loading.signal.aborted && revision === this.revision)
                        this.label = 'Musik konnte nicht geladen werden. Sound erneut einschalten.';
                }
            })();
        }
        this.startMusic();
    }
}
