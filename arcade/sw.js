const OFFLINE_SCOPE = '/arcade/';
const CACHE_PREFIX = 'wutbuergaz-';
const WORKER_URL = '/arcade/sw.js';
const MANIFEST_URL = '/arcade/game-load.json';
const COMPLETE_MARKER = '/arcade/offline-complete';
const STALE_MARKER = '/arcade/offline-stale';
const VERSION_PATTERN = /^[a-f0-9]{12}$/;
const SHELL_PATTERN = /^\/arcade\/(?:|manifest\.webmanifest|[a-z-]+\.css|js\/[a-z-]+\.js|brand\/[a-z0-9-]+\.(?:svg|png))$/;
const MEDIA_PATTERN = /^\/arcade\/(?:figures|backgrounds|audio|clips)\/[a-z0-9-]+\.(?:png|mp3|wav|mp4)$/;
const BRAND_PATTERN = /^\/arcade\/brand\/[a-z0-9-]+\.(?:svg|png)$/;
const CODE_PATTERN = /^\/arcade\/(?:js\/[a-z-]+\.js|[a-z-]+\.css)$/;
function cacheName(version) {
    if (!VERSION_PATTERN.test(version))
        throw new Error('Ungültige Versionskennung.');
    return CACHE_PREFIX + version;
}
async function versionOf(bytes) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        return null;
    const digest = await subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('').slice(0, 12);
}
function shellFiles(value) {
    if (typeof value !== 'object' || value === null || !('shell' in value) || !Array.isArray(value.shell) || !value.shell.length)
        throw new Error('Hüllenliste fehlt.');
    const seen = new Set();
    return value.shell.map((item) => {
        if (typeof item !== 'object' || item === null || !('url' in item) || !('build' in item) || typeof item.url !== 'string' || !SHELL_PATTERN.test(item.url) || typeof item.build !== 'string' || !VERSION_PATTERN.test(item.build) || seen.has(item.url))
            throw new Error('Ungültige Hüllenliste.');
        seen.add(item.url);
        return { url: item.url, build: item.build };
    });
}
const BYPASS = { kind: 'bypass' };
function route(method, url, origin) {
    if (method !== 'GET')
        return BYPASS;
    let target;
    try {
        target = new URL(url);
    }
    catch {
        return BYPASS;
    }
    const path = target.pathname;
    if (target.origin !== origin || !path.startsWith(OFFLINE_SCOPE))
        return BYPASS;
    if (path === OFFLINE_SCOPE || path === '/arcade/index.html')
        return { kind: 'network-first', key: OFFLINE_SCOPE };
    if (path === MANIFEST_URL || path === '/arcade/manifest.webmanifest' || CODE_PATTERN.test(path))
        return { kind: 'network-first', key: path };
    if (MEDIA_PATTERN.test(path) || BRAND_PATTERN.test(path))
        return { kind: 'cache-first', key: path };
    return BYPASS;
}
function plan(kind, state, reload = false) {
    if (!state.complete)
        return 'network';
    if (state.stale || state.fallback || reload)
        return 'network-first';
    return kind;
}
function obsoleteCaches(names, current) {
    return names.filter(name => name.startsWith(CACHE_PREFIX) && name !== current);
}
async function fallbackCache(storage, current) {
    for (const name of obsoleteCaches(await storage.keys(), current).reverse()) {
        const cache = await storage.open(name);
        if (await cache.match(COMPLETE_MARKER))
            return cache;
    }
    return null;
}
function mediaType(url) {
    const extension = url.replace(/[?#].*$/, '').match(/\.([a-z0-9]+)$/)?.[1] ?? '';
    return { png: 'image/png', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', svg: 'image/svg+xml', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', html: 'text/html; charset=utf-8', json: 'application/json' }[extension] ?? 'application/octet-stream';
}
function byteRange(header, size) {
    if (!header)
        return null;
    const match = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!match || !size || (!match[1] && !match[2]))
        return false;
    const a = Number(match[1]), b = Number(match[2]);
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b))
        return false;
    const start = match[1] ? a : Math.max(0, size - b), end = match[1] ? (match[2] ? Math.min(b, size - 1) : size - 1) : size - 1;
    return start >= size || end < start || (!match[1] && b === 0) ? false : { start, end };
}
async function cachedResponse(cache, key, rangeHeader) {
    const hit = await cache.match(key, { ignoreSearch: true });
    if (!hit)
        return null;
    if (!rangeHeader)
        return hit;
    const body = await hit.arrayBuffer();
    const headers = new Headers(hit.headers);
    headers.set('Accept-Ranges', 'bytes');
    const range = byteRange(rangeHeader, body.byteLength);
    if (range === false) {
        headers.set('Content-Range', `bytes */${body.byteLength}`);
        headers.delete('Content-Length');
        return new Response(null, { status: 416, headers });
    }
    if (range === null)
        return new Response(body, { status: 200, headers });
    const slice = body.slice(range.start, range.end + 1);
    headers.set('Content-Range', `bytes ${range.start}-${range.end}/${body.byteLength}`);
    headers.set('Content-Length', String(slice.byteLength));
    return new Response(slice, { status: 206, headers });
}
async function respond(request, decision, deps) {
    const mode = plan(decision.kind, deps.state, request.cache === 'reload');
    if (mode === 'network')
        return deps.fetch(request);
    const rangeHeader = request.headers.get('range');
    if (mode === 'cache-first') {
        const hit = await cachedResponse(deps.cache, decision.key, rangeHeader);
        return hit ?? deps.fetch(request);
    }
    let response;
    try {
        response = await deps.fetch(request);
    }
    catch (error) {
        const hit = await cachedResponse(deps.cache, decision.key, rangeHeader);
        if (hit)
            return hit;
        throw error;
    }
    if (decision.key === MANIFEST_URL && response.ok)
        await noteManifestVersion(response, deps);
    return response;
}
async function noteManifestVersion(response, deps) {
    if (deps.state.fallback)
        return;
    const version = await versionOf(await response.clone().arrayBuffer());
    if (version === null)
        return;
    if (version !== deps.version) {
        if (deps.state.stale)
            return;
        deps.state.stale = true;
        await deps.cache.put(STALE_MARKER, new Response(version, { headers: { 'Content-Type': 'text/plain' } }));
    }
    else if (deps.state.stale) {
        deps.state.stale = false;
        await deps.cache.delete(STALE_MARKER);
    }
}

const WORKER_VERSION = '586894d11a51';
const worker = self;
let workerState = null;
async function currentState(cache) {
    if (workerState?.complete)
        return workerState;
    const complete = !!(await cache.match(COMPLETE_MARKER));
    workerState = { complete, stale: complete && !!(await cache.match(STALE_MARKER)) };
    return workerState;
}
worker.addEventListener('install', event => { event.waitUntil(worker.skipWaiting()); });
worker.addEventListener('activate', event => { event.waitUntil(worker.clients.claim()); });
worker.addEventListener('fetch', event => {
    const decision = route(event.request.method, event.request.url, worker.location.origin);
    if (decision.kind === 'bypass')
        return;
    event.respondWith((async () => {
        let deps;
        try {
            const name = cacheName(WORKER_VERSION), cache = await caches.open(name), state = await currentState(cache);
            const fallback = state.complete ? null : await fallbackCache(caches, name);
            deps = { cache: fallback ?? cache, fetch: (request) => fetch(request), version: WORKER_VERSION, state: fallback ? { complete: true, stale: true, fallback: true } : state };
        }
        catch {
            return fetch(event.request);
        }
        return respond(event.request, decision, deps);
    })());
});
