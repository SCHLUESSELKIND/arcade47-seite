import { NEUTRAL_COMMAND } from './core.js';
export const GAMEPAD_TEST_VALUES = Object.freeze({ deadzone: .25 });
export class GamepadInput {
    identity = '';
    held = new Set();
    waitingForNeutral = true;
    poll(pads) {
        const pad = pads.find(p => p?.connected && p.mapping === 'standard');
        const empty = { command: NEUTRAL_COMMAND, pause: false, disconnected: false, connected: false, confirm: false, back: false, navigation: 0, unsupported: pads.some(p => p?.connected && p.mapping !== 'standard') };
        if (!pad) {
            const disconnected = Boolean(this.identity);
            this.identity = '';
            this.held.clear();
            this.waitingForNeutral = true;
            return { ...empty, disconnected };
        }
        const identity = `${pad.index}:${pad.id}`;
        const replaced = Boolean(this.identity && identity !== this.identity);
        if (identity !== this.identity) {
            this.identity = identity;
            this.held.clear();
            this.waitingForNeutral = true;
        }
        const down = new Set(pad.buttons.flatMap((b, i) => b.pressed || b.value > .5 ? [i] : []));
        const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0, dz = GAMEPAD_TEST_VALUES.deadzone;
        if (this.waitingForNeutral) {
            this.held = down;
            if (!down.size && Math.abs(x) < dz && Math.abs(y) < dz)
                this.waitingForNeutral = false;
            return { ...empty, connected: true, disconnected: replaced };
        }
        if (x < -dz)
            down.add(14);
        if (x > dz)
            down.add(15);
        if (y < -dz)
            down.add(12);
        if (y > dz)
            down.add(13);
        const fresh = (i) => down.has(i) && !this.held.has(i);
        const left = x < -dz || down.has(14), right = x > dz || down.has(15);
        const command = { axis: left === right ? 0 : left ? -1 : 1, attack: fresh(2), kick: fresh(1), jump: fresh(0) || fresh(12), crouch: y > dz || down.has(13), guard: down.has(4), ...(fresh(3) ? { signature: true } : {}) };
        const result = { ...empty, connected: true, command, confirm: fresh(0), back: fresh(1), navigation: (fresh(14) || fresh(12) ? -1 : fresh(15) || fresh(13) ? 1 : 0), pause: fresh(9) };
        this.held = down;
        return result;
    }
}
