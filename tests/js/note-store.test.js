import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createDexieNoteStore } from '../../resources/js/store/dexie-note-store.js';
import { createMemoryNoteStore } from '../../resources/js/store/memory-note-store.js';
import { createNote, mergeNotes, randomToken } from '../../resources/js/store/note-store.js';

test('creates notes with an 8-character token', () => {
    assert.match(createNote().token, /^[a-z0-9]{8}$/);
});

test('an imported note never takes another note’s link', () => {
    const mine = createNote({ token: 'abc12345' });
    const theirs = createNote({ token: 'abc12345' });
    const { write } = mergeNotes([mine], [theirs]);

    assert.notEqual(write[0].token, mine.token);
});

const stores = {
    dexie: () => createDexieNoteStore(`test-${randomToken()}`),
    memory: () => createMemoryNoteStore(),
};

for (const [name, open] of Object.entries(stores)) {
    describe(`${name} store`, () => {
        const withStore = (title, run) =>
            test(title, async () => {
                const store = open();
                try {
                    await run(store);
                } finally {
                    store.close();
                }
            });

        withStore('saves, reads, lists and deletes copies', async (store) => {
            const note = createNote({ title: 'One' });

            assert.deepEqual(await store.save(note), { ok: true });
            note.title = 'Changed after saving';
            assert.equal((await store.get(note.id)).title, 'One');
            assert.equal((await store.list()).length, 1);

            await store.delete(note.id);
            assert.equal(await store.get(note.id), undefined);
            assert.deepEqual(await store.list(), []);
        });

        withStore('refuses to overwrite a newer copy', async (store) => {
            const note = createNote({ title: 'First', updated: 100 });
            await store.save(note);
            await store.save({ ...note, title: 'From another tab', updated: 200 }, { since: 100 });

            // Edited later by the clock, but from the copy that is now out of date.
            const result = await store.save({ ...note, title: 'Stale', updated: 300 }, { since: 100 });

            assert.equal(result.ok, false);
            assert.equal(result.current.title, 'From another tab');
            assert.equal((await store.get(note.id)).title, 'From another tab');

            assert.equal((await store.save({ ...note, updated: 150 })).ok, false);
        });

        withStore('imports by id, keeping the newest', async (store) => {
            const older = createNote({ title: 'Older here', updated: 100 });
            const newer = createNote({ title: 'Newer here', updated: 500 });
            await store.save(older);
            await store.save(newer);

            const extra = createNote({ title: 'Extra', updated: 50 });
            const result = await store.importAll([
                { ...older, title: 'Newer in the file', updated: 200 },
                { ...newer, title: 'Older in the file', updated: 400 },
                extra,
            ]);

            assert.deepEqual(
                { added: result.added, updated: result.updated, unchanged: result.unchanged },
                { added: 1, updated: 1, unchanged: 1 },
            );
            assert.deepEqual(result.ids.sort(), [older.id, extra.id].sort());
            assert.deepEqual((await store.exportAll()).map((note) => note.title).sort(), [
                'Extra',
                'Newer here',
                'Newer in the file',
            ]);
        });
    });
}

test('dexie keeps notes between connections and tells other tabs', async () => {
    const name = `test-${randomToken()}`;
    const first = createDexieNoteStore(name);
    const second = createDexieNoteStore(name);
    const heard = new Promise((resolve) => second.subscribe(resolve));
    const note = createNote({ title: 'Kept' });

    await first.save(note);
    assert.deepEqual(await heard, [note.id]);
    first.close();
    second.close();

    const third = createDexieNoteStore(name);
    assert.equal((await third.get(note.id)).title, 'Kept');
    third.close();
});

test('a new note is empty and untitled', () => {
    const note = createNote();

    assert.equal(note.title, '');
    assert.deepEqual(note.doc, { type: 'doc', content: [{ type: 'paragraph' }] });
});
