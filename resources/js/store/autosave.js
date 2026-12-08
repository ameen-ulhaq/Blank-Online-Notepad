import { copyNote } from './note-store.js';

/**
 * Debounces edits into the store, and remembers which copy of each note this tab
 * started from, so that a newer one written elsewhere is never overwritten.
 *
 * @param {import('./note-store.js').NoteStore} store
 * @param {object} [options]
 * @param {number} [options.delay]
 * @param {() => void} [options.onChange] Something below may have changed.
 * @param {() => void} [options.onSaved]
 * @param {(id: string) => void} [options.onConflict]
 * @param {(error: Error) => void} [options.onError]
 * @param {ReturnType<typeof import('./rescue.js').createRescue>} [options.rescue]
 */
export function createAutosave(store, { delay = 350, onChange, onSaved, onConflict, onError, rescue } = {}) {
    const versions = new Map(); // id → `updated` of the copy last read or written here.
    const unsaved = new Map(); // id → the live note.
    const failed = new Set(); // ids whose last write did not happen.
    const writing = new Map(); // id → `updated` of the write under way.
    const parked = new Set(); // ids this tab has put in the rescue area.
    let timer = null;
    let running = 0;
    let queue = Promise.resolve();

    /** Runs writes in order. With none under way, one starts at once: the page may be closing. */
    function enqueue(task) {
        const run = running ? queue.then(task) : task();
        running++;
        queue = run
            .catch((error) => onError?.(error))
            .finally(() => {
                running--;
                onChange?.();
            });
        onChange?.();

        return run;
    }

    function unpark(id) {
        if (parked.delete(id)) rescue.drop(id);
    }

    function write(note) {
        const snapshot = copyNote(note);
        const { id } = snapshot;

        return enqueue(async () => {
            try {
                writing.set(id, snapshot.updated);
                const { ok } = await store.save(snapshot, { since: versions.get(id) });
                if (!ok) {
                    failed.add(id);
                    onConflict?.(id);

                    return;
                }
                versions.set(id, snapshot.updated);
                failed.delete(id);
                if (unsaved.get(id)?.updated === snapshot.updated) unsaved.delete(id);
                if (!unsaved.has(id)) unpark(id);
                onSaved?.();
            } catch (error) {
                failed.add(id);
                throw error;
            } finally {
                writing.delete(id);
            }
        }).catch(() => {}); // Reported by enqueue.
    }

    function flush() {
        clearTimeout(timer);
        timer = null;
        unsaved.forEach(write);
    }

    return {
        /** Call after every edit. */
        mark(note) {
            // Always later than the copy it replaces, even if the clock is behind.
            note.updated = Math.max(Date.now(), note.updated + 1);
            unsaved.set(note.id, note);
            clearTimeout(timer);
            timer = setTimeout(flush, delay);
            onChange?.();
        },

        flush,

        /** For a tab being hidden or closed: flushes, with a copy in case the write is cut off. */
        park() {
            if (rescue) {
                unsaved.forEach((note, id) => {
                    parked.add(id);
                    rescue.keep(copyNote(note), writing.get(id) ?? versions.get(id));
                });
            }
            flush();
        },

        /** Writes now, for a new or restored note. */
        save(note) {
            unsaved.set(note.id, note);

            return write(note);
        },

        /** Deletes, resolving to what was stored, which may be newer than this tab knew. */
        remove(id) {
            this.discard(id);

            return enqueue(async () => {
                const stored = await store.get(id);
                await store.delete(id);
                failed.delete(id); // A write queued before this one may have been refused.

                return stored;
            }).catch(() => undefined);
        },

        /** This tab now shows the stored copy. */
        seen(note) {
            versions.set(note.id, note.updated);
        },

        /** Drops any unwritten edit. */
        discard(id) {
            unpark(id);
            unsaved.delete(id);
            failed.delete(id);
            versions.delete(id);
            onChange?.();
        },

        version: (id) => versions.get(id),
        isUnsaved: (id) => unsaved.has(id),
        hasFailed: (id) => failed.has(id),
        unwritten: () => [...unsaved.values()].map(copyNote),
        settled: () => queue,

        get busy() {
            return timer !== null || running > 0;
        },

        get stuck() {
            return failed.size > 0;
        },
    };
}
