import { startPresence } from './presence.js';
import { track } from './traffic.js';
import { besuchMelden } from './einwilligung.js';
import { initGameApp } from './pwa-install.js';
import { bufferGame } from './preload.js';
import { OfflinePackage } from './offline-store.js';
const cover = document.getElementById('game-loading');
const status = document.getElementById('game-loading-status');
const retry = document.getElementById('game-loading-retry');
const progress = document.getElementById('game-loading-progress');
let running = false, lastPercent = 0, offlineDone = false, attempted = false;
const observers = new Set();
let settleOffline = () => { };
let offlineCompletion = new Promise(resolve => { settleOffline = resolve; });
initGameApp('wutbuergaz', async (progress) => { progress(lastPercent); observers.add(progress); try {
    if (!running && !offlineDone) {
        offlineCompletion = new Promise(resolve => { settleOffline = resolve; });
        void boot();
    }
    if (!await offlineCompletion)
        throw new Error('Offline-Paket nicht vollständig gespeichert. Erneut versuchen.');
    progress(100);
}
finally {
    observers.delete(progress);
} }, '/arcade/brand/arcade47-wortmarke.svg', document.getElementById('game-app-tools'));
function offlineDeps() {
    const workers = navigator.serviceWorker;
    if (!workers || typeof caches === 'undefined')
        return null;
    return { caches, fetch: (url, init) => fetch(url, init), register: async (url) => { const registration = await workers.register(url); await registration.update().catch(() => { }); } };
}
async function boot() {
    if (running)
        return;
    if (attempted)
        offlineCompletion = new Promise(resolve => { settleOffline = resolve; });
    attempted = true;
    running = true;
    if (retry)
        retry.hidden = true;
    try {
        const abort = new AbortController();
        const timeout = window.setTimeout(() => abort.abort(), 180000);
        let offline = null, manifest;
        try {
            const response = await fetch('/arcade/game-load.json', { signal: abort.signal, cache: 'no-cache' });
            if (!response.ok)
                throw new Error('Ladeverzeichnis nicht erreichbar.');
            const raw = await response.arrayBuffer();
            manifest = JSON.parse(new TextDecoder().decode(raw));
            offline = await OfflinePackage.open(raw, offlineDeps());
            const store = offline;
            await bufferGame(abort.signal, percent => { lastPercent = Math.min(95, percent); for (const notify of observers)
                notify(lastPercent); if (progress)
                progress.value = percent; if (status)
                status.textContent = `LOADING... ${percent} %`; }, store ? { manifest, verified: (file, bytes) => store.storeMedia(file, bytes) } : { manifest });
        }
        finally {
            clearTimeout(timeout);
        }
        if (status)
            status.textContent = 'BILDER AUFBAUEN...';
        const game = await import('./main.js');
        await game.initialAssets;
        await game.selectionReady();
        await Promise.all([...document.querySelectorAll('#game-shell img')].filter(image => image.getAttribute('src')).map(image => image.decode()));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        document.body.dataset['loading'] = 'ready';
        if (cover)
            cover.hidden = true;
        if (offline)
            void offline.complete(manifest).then(ok => { offlineDone = ok; if (ok) {
                lastPercent = 100;
                for (const notify of observers)
                    notify(100);
            } settleOffline(ok); });
        else
            settleOffline(false);
    }
    catch {
        settleOffline(false);
        if (status)
            status.textContent = 'LADEN FEHLGESCHLAGEN';
        if (retry)
            retry.hidden = false;
    }
    finally {
        running = false;
    }
}
retry?.addEventListener('click', () => { void boot(); });
void boot();
track('wutbuergaz');
startPresence('wutbuergaz');
besuchMelden('wutbuergaz');
