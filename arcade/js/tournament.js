import { CHARACTER_IDS } from './roster.js';
import { DIFFICULTIES } from './cpu.js';
export class Tournament {
    player;
    opponents;
    index = 0;
    retries = 0;
    complete = false;
    constructor(player) {
        this.player = player;
        this.opponents = CHARACTER_IDS.filter(id => id !== player);
    }
    get opponent() { return this.opponents[this.index]; }
    get difficulty() { return DIFFICULTIES[Math.min(2, Math.floor(this.index / 3))]; }
    get label() { return this.complete ? 'TOURNAMENT GEWONNEN' : `${this.index + 1}/${this.opponents.length} · WIEDERHOLUNG ${this.retries}/3`; }
    advance(winner) {
        if (this.complete)
            return 'champion';
        if (winner === 'player') {
            this.retries = 0;
            if (this.index === this.opponents.length - 1) {
                this.complete = true;
                return 'champion';
            }
            this.index++;
            return 'next';
        }
        if (this.retries < 3) {
            this.retries++;
            return 'retry';
        }
        this.index = 0;
        this.retries = 0;
        return 'restart';
    }
}
