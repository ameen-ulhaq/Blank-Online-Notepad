/**
 * A note. `doc` is Tiptap JSON; `token` is used for deep links (`#n-<token>`).
 *
 * @typedef {object} Note
 * @property {string} id
 * @property {string} token
 * @property {string} title
 * @property {number} updated Milliseconds since the epoch.
 * @property {object} doc
 */

/**
 * Where notes live. The UI talks only to this, so storage can be swapped.
 *
 * @typedef {object} NoteStore
 * @property {() => Promise<Note[]>} list
 * @property {(id: string) => Promise<Note|undefined>} get
 * @property {(note: Note) => Promise<void>} save
 * @property {(id: string) => Promise<void>} delete
 * @property {() => Promise<Note[]>} exportAll
 * @property {(notes: Note[]) => Promise<void>} importAll
 */

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** @returns {string} A random 8-character id. */
export function randomToken() {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => ALPHABET[byte % 36]).join('');
}

/** @returns {Note} */
export function createNote(fields = {}) {
    return {
        id: randomToken(),
        token: randomToken(),
        title: '',
        updated: Date.now(),
        doc: { type: 'doc', content: [{ type: 'paragraph' }] },
        ...fields,
    };
}
