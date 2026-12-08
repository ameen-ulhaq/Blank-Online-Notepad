// Writes public/sw.js after a build: resources/sw/worker.js plus the list of
// files to cache, taken from Vite's manifest, and a version that changes when
// any of them, or the page itself, changes.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Files with fixed names in public/.
export const SHELL = [
    '/manifest.webmanifest',
    '/favicon.ico',
    '/favicon.svg',
    '/icon-192.png',
    '/icon-512.png',
    '/icon-maskable-512.png',
    '/apple-touch-icon.png',
];

/** Every file the Vite manifest names, including chunks loaded on demand. */
export function buildFiles(manifest) {
    const files = Object.values(manifest).flatMap((chunk) => [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]);

    return [...new Set(files)].sort().map((file) => `/build/${file}`);
}

/** The files the page links to: the entry points and their styles. */
export function entryFiles(manifest) {
    return buildFiles(Object.fromEntries(Object.entries(manifest).filter(([, chunk]) => chunk.isEntry)));
}

const filesUnder = (directory) =>
    readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .sort();

export function renderWorker({ root = ROOT } = {}) {
    const manifest = JSON.parse(readFileSync(join(root, 'public/build/manifest.json'), 'utf8'));
    const precache = ['/', ...buildFiles(manifest), ...SHELL];
    const template = readFileSync(join(root, 'resources/sw/worker.js'), 'utf8');

    // Built files carry a hash in their name. The page and the fixed files do
    // not, so their sources go into the version.
    const hash = createHash('sha256').update(template).update(precache.join('\n'));
    [
        ...filesUnder(join(root, 'resources/views')),
        join(root, 'config/seo.php'),
        ...SHELL.map((url) => join(root, 'public', url)),
    ].forEach((path) => hash.update(readFileSync(path)));

    return template
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__PRECACHE__', JSON.stringify(precache, null, 4))
        .replace('__ENTRIES__', JSON.stringify(entryFiles(manifest)));
}

/** @returns {import('vite').Plugin} */
export function serviceWorker() {
    return {
        name: 'blank-service-worker',
        apply: 'build',
        writeBundle: {
            sequential: true,
            order: 'post',
            handler() {
                writeFileSync(join(ROOT, 'public/sw.js'), renderWorker());
            },
        },
    };
}
