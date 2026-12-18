import { ROSTER } from './roster.js';
export const ANIMATION_TEST_VALUES = Object.freeze({ idleFrameTicks: 12 });
export function characterFrame(state, character) {
    const frames = ROSTER[character].frames;
    if (state.y < 0)
        return frames.jump;
    if (state.crouching)
        return frames.crouch;
    if (state.guarding || state.attackTicks > 0 || state.playerFlash > 0)
        return frames.idleA;
    return Math.floor(state.tick / ANIMATION_TEST_VALUES.idleFrameTicks) % 2 === 0 ? frames.idleA : frames.idleB;
}
export function removeRedFringe(pixels, width = pixels.length / 4, height = 1) {
    const count = width * height;
    const visited = new Uint8Array(count);
    const isFringeColor = (i) => pixels[i * 4 + 3] > 0 && ((pixels[i * 4] > 200 && pixels[i * 4 + 1] < 70 && pixels[i * 4 + 2] < 70) ||
        (pixels[i * 4] > 230 && pixels[i * 4 + 1] > 230 && pixels[i * 4 + 2] < 60));
    for (let seed = 0; seed < count; seed += 1) {
        if (visited[seed] || !isFringeColor(seed))
            continue;
        const stack = [seed], component = [];
        let touchesTransparency = false;
        visited[seed] = 1;
        while (stack.length) {
            const i = stack.pop();
            component.push(i);
            const x = i % width, y = Math.floor(i / width);
            if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || pixels[i * 4 + 3] < 128)
                touchesTransparency = true;
            const neighbors = [x > 0 ? i - 1 : -1, x + 1 < width ? i + 1 : -1, y > 0 ? i - width : -1, y + 1 < height ? i + width : -1];
            for (const n of neighbors) {
                if (n < 0)
                    continue;
                if (pixels[n * 4 + 3] < 128)
                    touchesTransparency = true;
                if (!visited[n] && isFringeColor(n)) {
                    visited[n] = 1;
                    stack.push(n);
                }
            }
        }
        if (touchesTransparency)
            for (const i of component)
                pixels[i * 4 + 3] = 0;
    }
}
const atlasCache = new WeakMap();
export function cleanAtlas(image) {
    const cached = atlasCache.get(image);
    if (cached)
        return cached;
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Atlas-Import benötigt Canvas 2D');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    removeRedFringe(pixels.data, canvas.width, canvas.height);
    ctx.putImageData(pixels, 0, 0);
    atlasCache.set(image, canvas);
    return canvas;
}
