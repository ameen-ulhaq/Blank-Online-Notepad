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

/** @typedef {{ ok: true } | { ok: false, current: Note }} SaveResult */

/** @typedef {{ added: number, updated: number, unchanged: number, ids: string[] }} ImportResult */

/**
 * Where notes live. The UI talks only to this, so storage can be swapped.
 *
 * @typedef {object} NoteStore
 * @property {() => Promise<Note[]>} list
 * @property {(id: string) => Promise<Note|undefined>} get
 * @property {(note: Note, options?: { since?: number }) => Promise<SaveResult>} save
 *   Refused when the stored copy is newer than `since`: the `updated` of the copy
 *   the caller started from, or of the note itself when not given.
 * @property {(id: string) => Promise<void>} delete
 * @property {() => Promise<Note[]>} exportAll
 * @property {(notes: Note[]) => Promise<ImportResult>} importAll Merges by id, keeping the newest.
 * @property {(listener: (ids: string[]) => void) => () => void} subscribe
 *   Reports notes changed elsewhere, such as in another tab.
 * @property {() => void} close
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

/**
 * The title for a new note: "Note 1", then "Note 2", and so on. One more than
 * the highest number in use, so a number is never reused after a deletion.
 *
 * @param {Pick<Note, 'title'>[]} notes
 */
export function nextTitle(notes) {
    const highest = notes.reduce((top, { title }) => {
        const match = /^Note (\d+)$/.exec(title ?? '');

        return match ? Math.max(top, Number(match[1])) : top;
    }, 0);

    return `Note ${highest + 1}`;
}

/** Notes are plain JSON. This also unwraps Alpine's proxies, which IndexedDB rejects. */
export const copyNote = (note) => JSON.parse(JSON.stringify(note));

/**
 * Works out what an import should write: unknown ids are added, known ones are
 * replaced only by a newer copy.
 *
 * @param {Note[]} existing
 * @param {Note[]} incoming
 */
export function mergeNotes(existing, incoming) {
    const byId = new Map(existing.map((note) => [note.id, note]));
    const tokens = new Map(existing.map((note) => [note.token, note.id]));
    const write = new Map();
    let added = 0;
    let updated = 0;
    let unchanged = 0;

    for (const note of incoming) {
        const current = byId.get(note.id);

        if (current && current.updated >= note.updated) {
            unchanged++;
            continue;
        }

        const next = copyNote(note);
        // A link must lead to one note only.
        if (tokens.has(next.token) && tokens.get(next.token) !== next.id) next.token = randomToken();

        if (!current) added++;
        else if (!write.has(next.id)) updated++;

        byId.set(next.id, next);
        tokens.set(next.token, next.id);
        write.set(next.id, next);
    }

    return { write: [...write.values()], added, updated, unchanged };
}
