import { Dexie } from 'dexie';
import { copyNote, mergeNotes } from './note-store.js';

/**
 * Notes in IndexedDB. Other tabs hear about writes over a BroadcastChannel.
 *
 * @returns {import('./note-store.js').NoteStore}
 */
export function createDexieNoteStore(name = 'blank') {
    const db = new Dexie(name);

    // Schema changes get a new version() block; never edit a released one.
    db.version(1).stores({ notes: 'id, token, updated' });

    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
    const announce = (ids) => ids.length && channel?.postMessage({ ids });

    return {
        list: () => db.notes.toArray(),
        get: (id) => db.notes.get(id),

        async save(note, { since = note.updated } = {}) {
            const next = copyNote(note);

            // Checked and written in one transaction, so no other tab can slip in between.
            const result = await db.transaction('rw', db.notes, async () => {
                const current = await db.notes.get(next.id);
                if (current && current.updated > since) return { ok: false, current };

                await db.notes.put(next);

                return { ok: true };
            });
            if (result.ok) announce([next.id]);

            return result;
        },

        async delete(id) {
            await db.notes.delete(id);
            announce([id]);
        },

        exportAll: () => db.notes.toArray(),

        async importAll(incoming) {
            const { write, ...counts } = await db.transaction('rw', db.notes, async () => {
                const merged = mergeNotes(await db.notes.toArray(), incoming);
                await db.notes.bulkPut(merged.write);

                return merged;
            });
            const ids = write.map((note) => note.id);
            announce(ids);

            return { ...counts, ids };
        },

        subscribe(listener) {
            const receive = (event) => listener(event.data.ids);
            channel?.addEventListener('message', receive);

            return () => channel?.removeEventListener('message', receive);
        },

        close() {
            channel?.close();
            db.close();
        },
    };
}
