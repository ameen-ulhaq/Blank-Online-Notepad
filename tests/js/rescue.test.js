import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutosave } from '../../resources/js/store/autosave.js';
import { createMemoryNoteStore } from '../../resources/js/store/memory-note-store.js';
import { createNote } from '../../resources/js/store/note-store.js';
import { createRescue, recover } from '../../resources/js/store/rescue.js';

function fakeStorage() {
    const items = new Map();

    return {
        get length() {
            return items.size;
        },
        key: (index) => [...items.keys()][index],
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => items.set(key, value),
        removeItem: (key) => items.delete(key),
    };
}

/** A store whose writes never finish, as when the page closes under them. */
const cutOff = (store) => ({ ...store, save: () => new Promise(() => {}) });

async function closeMidWrite(note, store, rescue) {
    const autosave = createAutosave(cutOff(store), { delay: 10_000, rescue });
    autosave.seen(note);
    note.title = 'Typed just before closing';
    autosave.mark(note);
    autosave.park();
}

test('an edit cut off by closing is written on the next visit', async () => {
    const note = createNote({ title: 'Before', updated: 100 });
    const store = createMemoryNoteStore([note]);
    const area = fakeStorage();
    const rescue = createRescue(() => area);

    await closeMidWrite(note, store, rescue);
    assert.equal((await store.get(note.id)).title, 'Before');

    await recover(rescue, store);
    assert.equal((await store.get(note.id)).title, 'Typed just before closing');
    assert.equal(area.length, 0);
});

test('it goes beside a newer copy, not over it', async () => {
    const note = createNote({ title: 'Before', updated: 100 });
    const store = createMemoryNoteStore([note]);
    const area = fakeStorage();
    const rescue = createRescue(() => area);

    await closeMidWrite(note, store, rescue);
    await store.save({ ...note, title: 'Newer', updated: note.updated + 1000 });
    await recover(rescue, store);

    assert.deepEqual((await store.list()).map((each) => each.title).sort(), [
        'Newer',
        'Typed just before closing (copy)',
    ]);
});

test('nothing stays parked once the write succeeds', async () => {
    const store = createMemoryNoteStore();
    const area = fakeStorage();
    const autosave = createAutosave(store, { rescue: createRescue(() => area) });

    autosave.mark(createNote({ title: 'Hidden tab' }));
    autosave.park();
    await autosave.settled();

    assert.equal(area.length, 0);
});

test('blocked localStorage is not an error', async () => {
    const rescue = createRescue(() => {
        throw new Error('SecurityError');
    });

    rescue.keep(createNote(), 1);
    assert.deepEqual(rescue.all(), []);
});
