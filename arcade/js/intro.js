import { cameraFor } from './camera.js';
import { TEST_VALUES } from './core.js';
export const INTRO_TEST_VALUES = Object.freeze({ durationMs: 2800, zoom: 2.2, maxFrameMs: 100 });
export class FightIntro {
    elapsed = 0;
    previous = null;
    reset() { this.elapsed = 0; this.previous = null; }
    get progress() { return this.elapsed / INTRO_TEST_VALUES.durationMs; }
    get complete() { return this.elapsed >= INTRO_TEST_VALUES.durationMs; }
    advance(time, active) {
        if (!active || !Number.isFinite(time)) {
            this.previous = null;
            return;
        }
        if (this.previous !== null)
            this.elapsed = Math.min(INTRO_TEST_VALUES.durationMs, this.elapsed + Math.max(0, Math.min(INTRO_TEST_VALUES.maxFrameMs, time - this.previous)));
        this.previous = time;
    }
}
export function introCamera(progress) {
    const base = cameraFor(), t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    const blend = Math.sin(Math.PI * t) ** 2;
    const center = (TEST_VALUES.startX + TEST_VALUES.opponentX + TEST_VALUES.bodyWidth) / 2;
    return { zoom: base.zoom + (INTRO_TEST_VALUES.zoom - base.zoom) * blend,
        centerX: base.centerX + (center - base.centerX) * blend };
}
