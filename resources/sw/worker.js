// The service worker. The build writes it to public/sw.js with the values
// below filled in (scripts/service-worker.js): do not edit that copy.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
// The scripts and styles the page itself names.
const ENTRIES = __ENTRIES__;

const PREFIX = 'blank-';
const CACHE = PREFIX + VERSION;
// Always from the network.
const PASS = ['/sw.js', '/robots.txt', '/sitemap.xml', '/up'];

async function install() {
    const cache = await caches.open(CACHE);
    // A built file's name changes with its content, so the copy the browser has
    // just downloaded will do. The others must come from the server.
    await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: url.startsWith('/build/') ? 'default' : 'reload' })));

    // A server halfway through a deploy can hand out the previous page. Cached,
    // it would ask for files that are not here, so fail and try again later.
    const html = await (await cache.match('/', { ignoreVary: true })).text();
    if (!ENTRIES.every((url) => html.includes(url))) {
        await caches.delete(CACHE);
        throw new Error('The page does not match this version yet.');
    }
}

// All or nothing: a half-filled cache never takes over.
self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            // Tabs still running an earlier version may yet ask for its files,
            // so the two most recent old caches stay.
            const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
            await Promise.all(old.slice(0, -2).map((key) => caches.delete(key)));
            await self.clients.claim();
        })(),
    );
});

// Sent when the person presses "Update".
self.addEventListener('message', (event) => {
    if (event.data === 'skip-waiting') self.skipWaiting();
});

/** The app page comes from this version's cache, so it always matches its scripts. */
async function page(request, path) {
    const shell = await (await caches.open(CACHE)).match('/', { ignoreVary: true });
    if (path === '/' && shell) return shell;

    try {
        return await fetch(request);
    } catch (error) {
        if (shell) return shell;
        throw error;
    }
}

async function file(request) {
    const own = await (await caches.open(CACHE)).match(request, { ignoreVary: true });

    return own ?? (await caches.match(request, { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Not answering leaves the request to the browser.
    if (request.method !== 'GET' || url.origin !== self.location.origin || PASS.includes(url.pathname)) return;

    event.respondWith(request.mode === 'navigate' ? page(request, url.pathname) : file(request));
});
