import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutosave } from '../../resources/js/store/autosave.js';
import { createMemoryNoteStore } from '../../resources/js/store/memory-note-store.js';
import { createNote } from '../../resources/js/store/note-store.js';

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

test('writes once after the edits pause', async () => {
    const store = createMemoryNoteStore();
    let writes = 0;
    const autosave = createAutosave(store, { delay: 20, onSaved: () => writes++ });
    const note = createNote();

    for (const title of ['a', 'ab', 'abc']) {
        note.title = title;
        autosave.mark(note);
        await wait(5);
    }
    assert.equal(autosave.busy, true);
    assert.equal(await store.get(note.id), undefined);

    await wait(40);
    assert.equal((await store.get(note.id)).title, 'abc');
    assert.equal(writes, 1);
    assert.equal(autosave.busy, false);
});

test('flush writes a pending edit at once', async () => {
    const store = createMemoryNoteStore();
    const autosave = createAutosave(store, { delay: 10_000 });
    const note = createNote({ title: 'Closing' });

    autosave.mark(note);
    autosave.flush();
    await autosave.settled();

    assert.equal((await store.get(note.id)).title, 'Closing');
});

test('reports a conflict, and keeps refusing, when the note changed elsewhere', async () => {
    const note = createNote({ title: 'Start', updated: 100 });
    const store = createMemoryNoteStore([note]);
    const conflicts = [];
    const autosave = createAutosave(store, { delay: 0, onConflict: (id) => conflicts.push(id) });
    autosave.seen(note);

    await store.save({ ...note, title: 'Elsewhere', updated: 200 });

    for (const title of ['Mine', 'Mine again']) {
        note.title = title;
        autosave.mark(note);
        autosave.flush();
        await autosave.settled();
    }

    assert.deepEqual(conflicts, [note.id, note.id]);
    assert.equal((await store.get(note.id)).title, 'Elsewhere');
    assert.equal(autosave.isUnsaved(note.id), true);
    assert.equal(autosave.stuck, true);
});

test('keeps an edit that storage rejected, and writes it on the next try', async () => {
    const memory = createMemoryNoteStore();
    let full = true;
    const errors = [];
    const store = {
        ...memory,
        async save(...args) {
            if (full) throw new DOMException('Full', 'QuotaExceededError');

            return memory.save(...args);
        },
    };
    const autosave = createAutosave(store, { delay: 0, onError: (error) => errors.push(error.name) });
    const note = createNote({ title: 'Precious' });

    await autosave.save(note);
    await autosave.settled();
    assert.deepEqual(errors, ['QuotaExceededError']);
    assert.equal(autosave.unwritten()[0].title, 'Precious');

    full = false;
    autosave.flush();
    await autosave.settled();
    assert.equal((await memory.get(note.id)).title, 'Precious');
    assert.equal(autosave.stuck, false);
});

test('a delete waits for the write before it, and returns what it removed', async () => {
    const store = createMemoryNoteStore();
    const autosave = createAutosave(store);
    const note = createNote({ title: 'Gone' });

    autosave.save(note);
    const removed = await autosave.remove(note.id);

    assert.equal(removed.title, 'Gone');
    assert.deepEqual(await store.list(), []);
});

test('deleting a note in conflict leaves nothing stuck', async () => {
    const note = createNote({ updated: 100 });
    const store = createMemoryNoteStore([note]);
    const autosave = createAutosave(store);
    autosave.seen(note);
    await store.save({ ...note, updated: 200 });

    autosave.mark(note);
    autosave.flush();
    await autosave.remove(note.id);
    await autosave.settled();

    assert.equal(autosave.stuck, false);
});
