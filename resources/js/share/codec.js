// A token is the payload as JSON, deflated (zlib format, which carries a
// checksum) and written in base64url. A browser without CompressionStream writes
// the JSON uncompressed; the first byte tells the two apart.

import { damaged, ShareError } from './error.js';

export const LINK_WARN = 8 * 1024;
export const LINK_MAX = 32 * 1024;
/** Unpacked. A small link must not be able to fill memory. */
export const JSON_MAX = 1024 * 1024;

export const tooLarge = () => new ShareError('That shared link is too large to open. Nothing was opened.');

async function through(bytes, transform, limit) {
    const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
    const chunks = [];
    let size = 0;

    for (let part = await reader.read(); !part.done; part = await reader.read()) {
        size += part.value.length;
        if (size > limit) {
            await reader.cancel();
            throw tooLarge();
        }
        chunks.push(part.value);
    }

    return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

function toBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));

    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
    if (!/^[A-Za-z0-9_-]+$/.test(text)) throw damaged();
    try {
        return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
    } catch {
        throw damaged();
    }
}

/** @param {string} json */
export async function pack(json) {
    let bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'function') {
        bytes = await through(bytes, new CompressionStream('deflate'), Infinity);
    }

    return toBase64Url(bytes);
}

/** @returns {Promise<unknown>} The parsed JSON. */
export async function unpack(token) {
    if (token.length > LINK_MAX) throw tooLarge();

    let bytes = fromBase64Url(token);
    if (bytes[0] !== 0x7b) {
        // 0x7b is "{": anything else is compressed.
        if (typeof DecompressionStream !== 'function') {
            throw new ShareError('This browser is too old to open this shared link.');
        }
        try {
            bytes = await through(bytes, new DecompressionStream('deflate'), JSON_MAX);
        } catch (error) {
            throw error instanceof ShareError ? error : damaged();
        }
    }
    if (bytes.length > JSON_MAX) throw tooLarge();

    try {
        return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
        throw damaged();
    }
}
