export function loadFiles(value) {
    if (typeof value !== 'object' || value === null || !('files' in value) || !Array.isArray(value.files) || !value.files.length)
        throw new Error('Ladeverzeichnis fehlt.');
    const seen = new Set();
    return value.files.map((item) => {
        if (typeof item !== 'object' || item === null || !('url' in item) || !('bytes' in item) || !('sha256' in item) || typeof item.url !== 'string' || !/^\/arcade\/(figures|backgrounds|audio|clips)\/[a-z0-9-]+\.(png|mp3|wav|mp4)$/.test(item.url) || typeof item.bytes !== 'number' || !Number.isSafeInteger(item.bytes) || item.bytes <= 0 || typeof item.sha256 !== 'string' || !(/^[a-f0-9]{64}$/).test(item.sha256) || seen.has(item.url))
            throw new Error('Ungültiges Ladeverzeichnis.');
        seen.add(item.url);
        return { url: item.url, bytes: item.bytes, sha256: item.sha256 };
    });
}
export async function bufferGame(signal, progress, hooks = {}) {
    const loader = new AbortController(), stop = () => loader.abort();
    if (signal.aborted)
        loader.abort();
    else
        signal.addEventListener('abort', stop, { once: true });
    const report = (percent) => { if (!loader.signal.aborted)
        progress(percent); };
    try {
        let listing = hooks.manifest;
        if (listing === undefined) {
            const manifest = await fetch('/arcade/game-load.json', { signal: loader.signal, cache: 'no-cache' });
            if (!manifest.ok)
                throw new Error('Ladeverzeichnis nicht erreichbar.');
            listing = await manifest.json();
        }
        const files = loadFiles(listing), total = files.reduce((sum, file) => sum + file.bytes, 0);
        let next = 0, done = 0;
        report(0);
        const fetchChecked = async (file, cache) => {
            const response = await fetch(file.url, { signal: loader.signal, cache });
            if (!response.ok)
                throw new Error(`Nicht geladen: ${file.url}`);
            const bytes = await response.arrayBuffer();
            if (bytes.byteLength !== file.bytes)
                return null;
            if (globalThis.crypto?.subtle) {
                const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
                if (hash !== file.sha256)
                    return null;
            }
            return bytes;
        };
        const run = async () => {
            for (;;) {
                loader.signal.throwIfAborted();
                const file = files[next++];
                if (!file)
                    return;
                const bytes = await fetchChecked(file, 'force-cache') ?? await fetchChecked(file, 'reload');
                if (!bytes)
                    throw new Error(`Veraltete Datei: ${file.url}`);
                if (hooks.verified) {
                    loader.signal.throwIfAborted();
                    await hooks.verified(file, bytes);
                }
                done += file.bytes;
                report(Math.floor(done / total * 100));
            }
        };
        await Promise.all(Array.from({ length: 3 }, run));
    }
    catch (error) {
        loader.abort();
        throw error;
    }
    finally {
        signal.removeEventListener('abort', stop);
    }
}
