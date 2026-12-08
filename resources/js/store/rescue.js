// An IndexedDB write started as the page closes may never finish: the newer-copy
// check has to read before it writes. localStorage writes at once, so unwritten
// notes are parked there on the way out and put away on the next visit.

import { createNote } from './note-store.js';

const PREFIX = 'blank.pending.';

/** @param {() => Storage} storage Called on each use: merely reading `localStorage` can throw. */
export function createRescue(storage = () => localStorage) {
    const attempt = (action, fallback) => {
        try {
            return action(storage());
        } catch {
            return fallback; // Blocked or full: parking is a last resort, not a promise.
        }
    };

    return {
        keep: (note, since) => attempt((area) => area.setItem(PREFIX + note.id, JSON.stringify({ note, since }))),
        drop: (id) => attempt((area) => area.removeItem(PREFIX + id)),
        all: () =>
            attempt(
                (area) =>
                    Array.from({ length: area.length }, (_, index) => area.key(index))
                        .filter((key) => key.startsWith(PREFIX))
                        .map((key) => JSON.parse(area.getItem(key))),
                [],
            ),
    };
}

/**
 * Writes parked notes into the store. One that has since been changed elsewhere
 * is added beside the newer copy, never over it.
 *
 * @param {ReturnType<typeof createRescue>} rescue
 * @param {import('./note-store.js').NoteStore} store
 */
export async function recover(rescue, store) {
    const content = (note) => JSON.stringify([note.title, note.doc]);

    for (const { note, since } of rescue.all()) {
        try {
            const result = await store.save(note, { since });

            if (!result.ok && content(result.current) !== content(note)) {
                await store.save(createNote({ title: `${note.title || 'Untitled'} (copy)`, doc: note.doc }));
            }
            rescue.drop(note.id);
        } catch {
            // Left parked for another visit.
        }
    }
}
