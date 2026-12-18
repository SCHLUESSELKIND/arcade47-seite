import { TEST_VALUES } from './core.js';
export const VIEW_TEST_VALUES = Object.freeze({ zoom: 1.75, sideMargin: 60, topMargin: 35, floor: 855, worldFloor: 680, spritePadding: 40 });
export function cameraFor() {
    return { zoom: VIEW_TEST_VALUES.zoom,
        centerX: (TEST_VALUES.minimumX + TEST_VALUES.opponentX + TEST_VALUES.bodyWidth) / 2 };
}
