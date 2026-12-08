import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getSchema } from '@tiptap/core';
import { schemaExtensions } from '../../resources/js/editor/schema.js';
import { BackupError, parseBackup, toBackup } from '../../resources/js/store/backup.js';
import { createNote } from '../../resources/js/store/note-store.js';

const schema = getSchema(schemaExtensions);
const validDoc = (doc) => {
    try {
        schema.nodeFromJSON(doc).check();

        return true;
    } catch {
        return false;
    }
};
const file = (fields) => JSON.stringify({ app: 'blank', version: 1, notes: [], ...fields });
const rejects = (text, message) =>
    assert.throws(
        () => parseBackup(text, validDoc),
        (error) => error instanceof BackupError && message.test(error.message),
    );

test('writes the documented shape and reads it back', () => {
    const notes = [createNote({ title: 'One' })];
    const text = toBackup(notes, new Date('2026-12-08T10:00:00Z'));
    const data = JSON.parse(text);

    assert.deepEqual(Object.keys(data), ['app', 'version', 'exportedAt', 'notes']);
    assert.equal(data.app, 'blank');
    assert.equal(data.version, 1);
    assert.equal(data.exportedAt, '2026-12-08T10:00:00.000Z');
    assert.deepEqual(parseBackup(text, validDoc), notes);
});

test('rejects other files and unknown versions', () => {
    rejects('not json', /not a Blank backup/);
    rejects('{"notes":[]}', /not a Blank backup/);
    rejects('null', /not a Blank backup/);
    rejects(file({ version: 2 }), /version 2/);
});

test('rejects a damaged backup as a whole', () => {
    const good = createNote();

    rejects(file({ notes: 'none' }), /damaged/);
    rejects(file({ notes: [good, { ...good, id: '' }] }), /damaged/);
    rejects(file({ notes: [{ ...good, updated: 'yesterday' }] }), /damaged/);
    rejects(file({ notes: [{ ...good, token: '"><img>' }] }), /damaged/);
    rejects(file({ notes: [{ ...good, doc: { type: 'doc', content: [{ type: 'iframe' }] } }] }), /damaged/);
});
