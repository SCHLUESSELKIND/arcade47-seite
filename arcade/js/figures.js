import { assetUrl } from './asset-url.js';
import { OUTCOME_ROSTER } from './outcome-roster.js';
import { ATTACK_ROSTER } from './attack-roster.js';
import { ROSTER } from './roster.js';
const cache = new Map();
export function loadImage(path) {
    const cached = cache.get(path);
    if (cached)
        return cached;
    const loading = new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => { if (typeof image.decode === 'function')
            void image.decode().then(() => resolve(image), reject);
        else
            resolve(image); };
        image.onerror = () => reject(new Error(`Kämpferbild nicht geladen: ${path}`));
        image.src = assetUrl(path);
    });
    cache.set(path, loading);
    void loading.catch(() => { cache.delete(path); });
    return loading;
}
export async function loadFigures(player = 'mandy', opponent = 'kevin', includeOutcomes = false) {
    const [playerAtlas, opponentAtlas, playerAttacks, opponentAttacks] = await Promise.all([loadImage(ROSTER[player].url), loadImage(ROSTER[opponent].url), loadImage(ATTACK_ROSTER[player].url), loadImage(ATTACK_ROSTER[opponent].url)]);
    const base = { playerAtlas, opponentAtlas, playerAttacks, opponentAttacks };
    if (!includeOutcomes)
        return base;
    const [playerOutcomes, opponentOutcomes] = await Promise.all([loadImage(OUTCOME_ROSTER[player].url), loadImage(OUTCOME_ROSTER[opponent].url)]);
    return { ...base, playerOutcomes, opponentOutcomes };
}
