export class FrameMetrics {
    samples = [];
    next = 0;
    total = 0;
    elapsed = 0;
    longFrames = 0;
    maximum = 0;
    record(milliseconds) {
        if (!Number.isFinite(milliseconds) || milliseconds <= 0)
            return;
        this.samples[this.next] = milliseconds;
        this.next = (this.next + 1) % 3600;
        this.total += 1;
        this.elapsed += milliseconds;
        this.maximum = Math.max(this.maximum, milliseconds);
        if (milliseconds > 20)
            this.longFrames += 1;
    }
    snapshot() {
        const ordered = [...this.samples].sort((a, b) => a - b);
        const percentile = (fraction) => ordered.length === 0 ? null : ordered[Math.max(0, Math.ceil(fraction * ordered.length) - 1)] ?? null;
        return { samples: this.total, windowSamples: ordered.length, elapsedMs: this.elapsed,
            p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99),
            maxMs: this.total ? this.maximum : null, framesOver20Ms: this.longFrames,
            averageFps: this.elapsed ? this.total * 1000 / this.elapsed : null,
            scope: 'Sichtbare, laufende rAF-Bildabstände; keine Eingabe-bis-Photonen-Messung' };
    }
}
