import { TEST_VALUES } from './core.js';
import { VIEW_TEST_VALUES } from './camera.js';
export const MOBILE_CAMERA_TEST_VALUES = Object.freeze({ left: 160, right: 128, top: 24, bottom: 12,
    spritePadding: VIEW_TEST_VALUES.spritePadding + TEST_VALUES.bodyHeight * .35 });
export function mobileCameraFor(cssWidth, cssHeight, highestY = 0, hudBottomCss = 0) {
    const w = Math.max(1, cssWidth), h = Math.max(1, cssHeight), v = MOBILE_CAMERA_TEST_VALUES;
    const scale = Math.max(w / TEST_VALUES.width, h / TEST_VALUES.height);
    const cropTop = (TEST_VALUES.height - h / scale) / 2;
    const zoom = VIEW_TEST_VALUES.zoom;
    const targetCenter = (v.left + w - v.right) / 2;
    const worldCenter = (TEST_VALUES.minimumX + TEST_VALUES.opponentX + TEST_VALUES.bodyWidth) / 2;
    const floor = Math.max(cropTop + (h - v.bottom) / scale, cropTop + Math.max(v.top, hudBottomCss + 8) / scale + (TEST_VALUES.bodyHeight - Math.min(0, highestY)) * zoom);
    return { zoom, centerX: worldCenter - (targetCenter - w / 2) / (zoom * scale), floor, scale, cropTop };
}
