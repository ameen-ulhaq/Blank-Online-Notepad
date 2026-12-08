import { createDexieNoteStore } from './dexie-note-store.js';
import { createMemoryNoteStore } from './memory-note-store.js';

/**
 * IndexedDB when the browser allows it, otherwise memory.
 *
 * @returns {Promise<{ store: import('./note-store.js').NoteStore, persistent: boolean }>}
 */
export async function openStore() {
    try {
        const store = createDexieNoteStore();
        await store.list(); // Fails here when storage is blocked.

        return { store, persistent: true };
    } catch {
        return { store: createMemoryNoteStore(), persistent: false };
    }
}
