// Used when the browser refuses IndexedDB: notes then last only as long as the tab.

import { copyNote, mergeNotes } from './note-store.js';

/**
 * @param {import('./note-store.js').Note[]} [initial]
 * @returns {import('./note-store.js').NoteStore}
 */
export function createMemoryNoteStore(initial = []) {
    const notes = new Map(initial.map((note) => [note.id, copyNote(note)]));
    const all = () => [...notes.values()].map(copyNote);

    return {
        list: async () => all(),
        get: async (id) => (notes.has(id) ? copyNote(notes.get(id)) : undefined),
        async save(note, { since = note.updated } = {}) {
            const current = notes.get(note.id);
            if (current && current.updated > since) return { ok: false, current: copyNote(current) };

            notes.set(note.id, copyNote(note));

            return { ok: true };
        },
        delete: async (id) => void notes.delete(id),
        exportAll: async () => all(),
        async importAll(incoming) {
            const { write, ...counts } = mergeNotes(all(), incoming);
            write.forEach((note) => notes.set(note.id, note));

            return { ...counts, ids: write.map((note) => note.id) };
        },
        subscribe: () => () => {},
        close: () => {},
    };
}
