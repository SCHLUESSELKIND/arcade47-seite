import { NEUTRAL_COMMAND } from './core.js';
const actions = ['left', 'right', 'jump', 'crouch', 'attack', 'kick', 'guard', 'signature'];
export function isTouchAction(value) {
    return actions.some(action => action === value);
}
export class TouchInput {
    pointers = new Map();
    pending = new Set();
    stickX = 0;
    stickY = 0;
    jumpArmed = true;
    setStick(x, y) {
        this.stickX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
        this.stickY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
        if (this.stickY > -.2)
            this.jumpArmed = true;
        if (this.stickY < -.55 && this.jumpArmed) {
            this.pending.add('jump');
            this.jumpArmed = false;
        }
    }
    down(pointer, action) {
        const wasHeld = [...this.pointers.values()].includes(action);
        this.pointers.set(pointer, action);
        if (!wasHeld)
            this.pending.add(action);
    }
    up(pointer) { this.pointers.delete(pointer); }
    clear() { this.pointers.clear(); this.pending.clear(); this.stickX = 0; this.stickY = 0; this.jumpArmed = true; }
    held(action) { return [...this.pointers.values()].includes(action); }
    read() {
        const left = this.held('left') || this.stickX < -.25, right = this.held('right') || this.stickX > .25;
        const command = { ...NEUTRAL_COMMAND,
            axis: left === right ? 0 : left ? -1 : 1, crouch: this.held('crouch') || this.stickY > .45, guard: this.held('guard'),
            jump: this.pending.has('jump'), attack: this.pending.has('attack'), kick: this.pending.has('kick'),
            signature: this.pending.has('signature'),
        };
        this.pending.clear();
        return command;
    }
}
export function bindTouchControls(root, input, enabled, activate = () => { }) {
    const buttons = Array.from(root.querySelectorAll('button[data-touch]'));
    const refresh = () => {
        for (const button of buttons) {
            const action = button.dataset['touch'];
            button.setAttribute('aria-pressed', String(isTouchAction(action) && input.held(action)));
        }
    };
    for (const button of buttons) {
        button.addEventListener('pointerdown', event => {
            const action = button.dataset['touch'];
            if (!enabled() || !isTouchAction(action) || (event.pointerType === 'mouse' && event.button !== 0))
                return;
            event.preventDefault();
            event.stopPropagation();
            activate();
            input.down(event.pointerId, action);
            button.setPointerCapture(event.pointerId);
            refresh();
        });
        const release = (event) => { input.up(event.pointerId); refresh(); };
        button.addEventListener('pointerup', release);
        button.addEventListener('pointercancel', () => { input.clear(); refresh(); });
        button.addEventListener('lostpointercapture', release);
        button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); });
        button.addEventListener('contextmenu', event => event.preventDefault());
    }
    return () => { input.clear(); refresh(); };
}
