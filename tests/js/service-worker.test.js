import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildFiles, entryFiles, SHELL } from '../../scripts/service-worker.js';

const template = readFileSync(new URL('../../resources/sw/worker.js', import.meta.url), 'utf8');

/** Loads the worker with a pretend browser and returns what it does with a request. */
function load({ cached = [], online = true } = {}) {
    const listeners = {};
    const cache = { match: async (key) => (cached.includes(key.url ?? key) ? `cached ${key.url ?? key}` : undefined) };

    runInNewContext(template.replace('__PRECACHE__', '[]').replace('__ENTRIES__', '[]'), {
        self: {
            location: { origin: 'https://blank.test' },
            addEventListener: (type, listener) => (listeners[type] = listener),
        },
        caches: { open: async () => cache, match: cache.match },
        fetch: async (request) => {
            if (!online) throw new TypeError('offline');

            return `network ${request.url}`;
        },
        URL,
    });

    return (path, { method = 'GET', mode = 'no-cors', origin = 'https://blank.test' } = {}) => {
        let answer = 'left to the browser';
        listeners.fetch({
            request: { url: origin + path, method, mode },
            respondWith: (response) => (answer = response),
        });

        return answer;
    };
}

test('leaves robots.txt, the sitemap, the health check and itself to the network', () => {
    const request = load();

    for (const path of ['/robots.txt', '/sitemap.xml', '/up', '/sw.js']) {
        assert.equal(request(path), 'left to the browser', path);
        assert.equal(request(path, { mode: 'navigate' }), 'left to the browser', path);
    }
    assert.equal(request('/', { method: 'POST' }), 'left to the browser');
    assert.equal(request('/x.js', { origin: 'https://elsewhere.test' }), 'left to the browser');
});

test('serves the app page from the cache, with or without a query', async () => {
    const request = load({ cached: ['/'] });

    assert.equal(await request('/', { mode: 'navigate' }), 'cached /');
    assert.equal(await request('/?source=home', { mode: 'navigate' }), 'cached /');
});

test('asks the network for other pages, falling back to the app when offline', async () => {
    assert.equal(await load({ cached: ['/'] })('/other', { mode: 'navigate' }), 'network https://blank.test/other');
    assert.equal(await load({ cached: ['/'], online: false })('/other', { mode: 'navigate' }), 'cached /');
});

test('precaches every built file, including chunks loaded on demand', () => {
    const files = buildFiles({
        'app.css': { file: 'assets/app-1.css' },
        'app.js': { file: 'assets/app-2.js', css: ['assets/app-1.css'], dynamicImports: ['canvas.js'] },
        'canvas.js': { file: 'assets/canvas-3.js', isDynamicEntry: true },
    });

    assert.deepEqual(files, ['/build/assets/app-1.css', '/build/assets/app-2.js', '/build/assets/canvas-3.js']);
});

test('every fixed file in the precache list exists', () => {
    for (const url of SHELL) {
        assert.ok(readFileSync(new URL(`../../public${url}`, import.meta.url)).length > 0, url);
    }
});

test('an install fails when the server still sends the previous page', async () => {
    async function installWith(html) {
        const listeners = {};
        const deleted = [];
        runInNewContext(template.replace('__PRECACHE__', '["/"]').replace('__ENTRIES__', '["/build/app-2.js"]'), {
            self: { addEventListener: (type, listener) => (listeners[type] = listener) },
            caches: {
                open: async () => ({ addAll: async () => {}, match: async () => ({ text: async () => html }) }),
                delete: async (key) => deleted.push(key),
            },
            Request: class {},
        });

        let done;
        listeners.install({ waitUntil: (promise) => (done = promise) });
        await done;

        return deleted;
    }

    assert.deepEqual(await installWith('<script src="https://blank.test/build/app-2.js">'), []);
    await assert.rejects(installWith('<script src="https://blank.test/build/app-1.js">'), /does not match/);
});

test('the page is checked against its entry files only', () => {
    const manifest = {
        'app.js': { file: 'assets/app-2.js', isEntry: true },
        'canvas.js': { file: 'assets/canvas-3.js' },
    };

    assert.deepEqual(entryFiles(manifest), ['/build/assets/app-2.js']);
});
