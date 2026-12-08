import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryNoteStore } from '../../resources/js/store/memory-note-store.js';
import { createNote } from '../../resources/js/store/note-store.js';

test('creates notes with an 8-character token', () => {
    assert.match(createNote().token, /^[a-z0-9]{8}$/);
});

test('saves, reads, deletes and imports copies of notes', async () => {
    const store = createMemoryNoteStore();
    const note = createNote({ title: 'One' });

    await store.save(note);
    note.title = 'Changed after saving';
    assert.equal((await store.get(note.id)).title, 'One');

    const backup = await store.exportAll();
    await store.delete(note.id);
    assert.deepEqual(await store.list(), []);

    await store.importAll(backup);
    assert.equal((await store.list()).length, 1);
});
