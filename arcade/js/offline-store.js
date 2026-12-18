import { CACHE_PREFIX, COMPLETE_MARKER, MANIFEST_URL, WORKER_URL, cacheName, mediaType, obsoleteCaches, shellFiles, versionOf } from './offline-cache.js';
export class OfflinePackage {
    name;
    cache;
    deps;
    manifestBytes;
    failed = false;
    constructor(name, cache, deps, manifestBytes) {
        this.name = name;
        this.cache = cache;
        this.deps = deps;
        this.manifestBytes = manifestBytes;
    }
    static async open(manifestBytes, deps) {
        if (!deps)
            return null;
        try {
            const version = await versionOf(manifestBytes);
            if (version === null)
                return null;
            const name = cacheName(version);
            return new OfflinePackage(name, await deps.caches.open(name), deps, manifestBytes);
        }
        catch {
            return null;
        }
    }
    get version() { return this.name.slice(CACHE_PREFIX.length); }
    async storeMedia(file, bytes) {
        if (this.failed)
            return;
        try {
            if (await this.cache.match(file.url))
                return;
            await this.cache.put(file.url, new Response(bytes, { headers: { 'Content-Type': mediaType(file.url), 'Content-Length': String(bytes.byteLength) } }));
        }
        catch {
            this.failed = true;
        }
    }
    async complete(manifest) {
        if (this.failed)
            return false;
        try {
            for (const file of shellFiles(manifest)) {
                if (await this.cache.match(file.url))
                    continue;
                const response = await this.deps.fetch(file.url, { cache: 'no-cache' });
                if (!response.ok)
                    throw new Error('Hülle nicht geladen: ' + file.url);
                const bytes = await response.arrayBuffer();
                if (file.url !== '/arcade/' && await versionOf(bytes) !== file.build)
                    throw new Error('Hülle passt nicht zum Build: ' + file.url);
                await this.cache.put(file.url, new Response(bytes, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? mediaType(file.url), 'Content-Length': String(bytes.byteLength) } }));
            }
            if (!await this.cache.match(MANIFEST_URL))
                await this.cache.put(MANIFEST_URL, new Response(this.manifestBytes, { headers: { 'Content-Type': 'application/json', 'Content-Length': String(this.manifestBytes.byteLength) } }));
            await this.deps.register(WORKER_URL);
            await this.cache.put(COMPLETE_MARKER, new Response(JSON.stringify({ version: this.version }), { headers: { 'Content-Type': 'application/json' } }));
            for (const name of obsoleteCaches(await this.deps.caches.keys(), this.name))
                await this.deps.caches.delete(name);
            return true;
        }
        catch {
            this.failed = true;
            return false;
        }
    }
}
