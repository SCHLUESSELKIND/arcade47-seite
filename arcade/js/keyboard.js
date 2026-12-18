export const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyS', 'KeyD', 'KeyW']);
export class KeyboardInput {
    held = new Set();
    attackPending = false;
    kickPending = false;
    jumpPending = false;
    signaturePending = false;
    down(code, repeat) {
        if (repeat || this.held.has(code) || !GAME_KEYS.has(code))
            return;
        this.held.add(code);
        if (code === 'KeyW')
            this.signaturePending = true;
        if (code === 'KeyD')
            this.kickPending = true;
        if (code === 'KeyA')
            this.attackPending = true;
        if (code === 'ArrowUp')
            this.jumpPending = true;
    }
    up(code) { this.held.delete(code); }
    clear() { this.signaturePending = false; this.held.clear(); this.attackPending = false; this.kickPending = false; this.jumpPending = false; }
    read() {
        const left = this.held.has('ArrowLeft');
        const right = this.held.has('ArrowRight');
        const result = { axis: left === right ? 0 : left ? -1 : 1,
            attack: this.attackPending, kick: this.kickPending, guard: this.held.has('KeyS'),
            jump: this.jumpPending, crouch: this.held.has('ArrowDown'), ...(this.signaturePending ? { signature: true } : {}) };
        this.signaturePending = false;
        this.attackPending = false;
        this.kickPending = false;
        this.jumpPending = false;
        return result;
    }
}
