// Temporary: notes are lost on reload. Replaced when IndexedDB storage lands.

// Notes are plain JSON, and this also unwraps Alpine's proxies.
const copy = (value) => JSON.parse(JSON.stringify(value));

/**
 * @param {import('./note-store.js').Note[]} [initial]
 * @returns {import('./note-store.js').NoteStore}
 */
export function createMemoryNoteStore(initial = []) {
    const notes = new Map(initial.map((note) => [note.id, copy(note)]));

    return {
        list: async () => copy([...notes.values()]),
        get: async (id) => (notes.has(id) ? copy(notes.get(id)) : undefined),
        save: async (note) => void notes.set(note.id, copy(note)),
        delete: async (id) => void notes.delete(id),
        exportAll: async () => copy([...notes.values()]),
        importAll: async (incoming) => incoming.forEach((note) => notes.set(note.id, copy(note))),
    };
}
