import { JSON_MAX, LINK_MAX, LINK_WARN, pack, unpack } from './codec.js';
import { readPayload, writePayload } from './payload.js';

const drawingsIn = (node) =>
    node.type === 'drawing' ? 1 : (node.content ?? []).reduce((total, child) => total + drawingsIn(child), 0);

export const kilobytes = (size) => `${(size / 1024).toFixed(1)} KB`;

/**
 * Builds a link that carries the whole note.
 *
 * @param {import('../store/note-store.js').Note} note
 * @param {'plain'|'nb'} view
 * @param {string} base The app's address, without a hash.
 * @param {(doc: object) => boolean} fits
 * @returns {Promise<{ ok: boolean, url: string, size: number, long: boolean, drawings: number }>}
 *   `ok` is false when no reliable link can be made; `size` is then 0 if unknown.
 */
export async function createShareLink(note, view, base, fits) {
    const drawings = drawingsIn(note.doc);
    const refused = (size = 0) => ({ ok: false, url: '', size, long: true, drawings });
    const json = JSON.stringify(writePayload(note, view));
    if (new TextEncoder().encode(json).length > JSON_MAX) return refused();

    // Never hand out a link that the other end would refuse.
    let shared;
    try {
        shared = readPayload(JSON.parse(json), fits);
    } catch {
        return refused();
    }

    const url = `${base}#n-${await pack(JSON.stringify(writePayload(shared, shared.view)))}`;
    if (url.length > LINK_MAX) return refused(url.length);

    return { ok: true, url, size: url.length, long: url.length > LINK_WARN, drawings };
}

/** @returns {Promise<ReturnType<typeof readPayload>>} */
export async function readShareToken(token, fits) {
    return readPayload(await unpack(token), fits);
}
