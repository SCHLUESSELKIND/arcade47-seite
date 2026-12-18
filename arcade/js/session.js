import { TEST_VALUES, NEUTRAL_COMMAND, DEFAULT_ATTACK_CONTACTS } from './core.js';
import { createMatch, stepMatch, nextRound } from './match.js';
import { KnockoutReplay } from './replay.js';
import { KeyboardInput } from './keyboard.js';
import { FrameMetrics } from './metrics.js';
export class ProbeSession {
    mode;
    replay = new KnockoutReplay();
    currentMatch;
    external = NEUTRAL_COMMAND;
    setExternalCommand(command) {
        this.external = { ...command, attack: command.attack || this.external.attack, kick: command.kick || this.external.kick, jump: command.jump || this.external.jump, ...(command.signature || this.external.signature ? { signature: true } : {}) };
    }
    readCommand() {
        const key = this.keyboard.read(), pad = this.external;
        this.external = { ...pad, attack: false, kick: false, jump: false, signature: false };
        return { axis: key.axis || pad.axis, attack: key.attack || pad.attack, kick: key.kick || pad.kick, jump: key.jump || pad.jump, crouch: key.crouch || pad.crouch, guard: key.guard || pad.guard, ...(key.signature || pad.signature ? { signature: true } : {}) };
    }
    rules = {};
    configure(rules) { this.rules = { ...this.rules, ...rules }; this.reset(); }
    constructor(mode = 'cpu') {
        this.mode = mode;
        this.currentMatch = createMatch(mode);
    }
    get current() { return this.currentMatch.fighter; }
    contacts = DEFAULT_ATTACK_CONTACTS;
    opponentContacts = { ...DEFAULT_ATTACK_CONTACTS, punch: { reach: TEST_VALUES.pulseReach, top: TEST_VALUES.pulseTop, height: TEST_VALUES.pulseHeight } };
    keyboard = new KeyboardInput();
    frameMetrics = new FrameMetrics();
    previousTime = null;
    warmup = true;
    accumulator = 0;
    isPaused = false;
    message = 'Kampf läuft';
    setAttackContacts(contacts) { this.contacts = contacts; }
    setOpponentContact(contact) { this.opponentContacts = { ...this.opponentContacts, punch: contact }; }
    setOpponentContacts(contacts) { this.opponentContacts = contacts; }
    get attackContacts() { return this.contacts; }
    get state() { return this.current; }
    get match() { return this.currentMatch; }
    get paused() { return this.isPaused; }
    get status() { return this.message; }
    get metrics() { return this.frameMetrics; }
    keyDown(code, repeat) { if (!this.isPaused && this.currentMatch.phase === 'fighting')
        this.keyboard.down(code, repeat); }
    keyUp(code) { this.keyboard.up(code); }
    pause(reason) {
        this.isPaused = true;
        this.message = reason;
        this.keyboard.clear();
        this.external = NEUTRAL_COMMAND;
        this.current.guarding = false;
        this.current.crouching = false;
        this.currentMatch.opponent.guarding = false;
        this.previousTime = null;
        this.accumulator = 0;
    }
    resume() {
        this.keyboard.clear();
        this.external = NEUTRAL_COMMAND;
        this.previousTime = null;
        this.accumulator = 0;
        this.warmup = true;
        this.isPaused = false;
        this.message = 'Kampf läuft';
    }
    reset() { this.replay.clear(); this.currentMatch = createMatch(this.mode, this.rules); this.frameMetrics = new FrameMetrics(); this.resume(); }
    nextRound() {
        if (!nextRound(this.currentMatch))
            return false;
        this.replay.clear();
        this.resume();
        return true;
    }
    advanceFrame(time) {
        if (this.isPaused || !Number.isFinite(time))
            return;
        if (this.currentMatch.phase !== 'fighting') {
            this.previousTime = null;
            this.accumulator = 0;
            return;
        }
        if (this.previousTime !== null) {
            const elapsed = time - this.previousTime;
            if (elapsed < 0) {
                this.pause('Unerwarteter Browser-Zeitsprung');
                return;
            }
            const warmup = this.warmup;
            this.warmup = false;
            if (elapsed > 250 && warmup) {
                this.previousTime = time;
                return;
            }
            this.frameMetrics.record(elapsed);
            if (elapsed > 250) {
                this.pause('Lange Browser-Unterbrechung');
                return;
            }
            this.accumulator += elapsed;
            const stepMs = 1000 / TEST_VALUES.tickRate;
            let steps = 0;
            while (this.accumulator >= stepMs && steps < 15) {
                this.replay.record(this.currentMatch);
                stepMatch(this.currentMatch, this.current.hitstopTicks > 0 ? NEUTRAL_COMMAND : this.readCommand(), this.contacts, this.opponentContacts, match => this.replay.record(match));
                this.accumulator -= stepMs;
                steps += 1;
                if (this.currentMatch.phase !== 'fighting') {
                    if (this.currentMatch.endReason === 'ko')
                        this.replay.start();
                    this.keyboard.clear();
                    this.accumulator = 0;
                    break;
                }
            }
        }
        this.previousTime = time;
    }
}
