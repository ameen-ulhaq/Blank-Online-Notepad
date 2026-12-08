import { getSchema } from '@tiptap/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanStrokes, pathData, strokeAt } from '../../resources/js/editor/drawing/strokes.js';
import { toMarkdown } from '../../resources/js/editor/markdown.js';
import { schemaExtensions } from '../../resources/js/editor/schema.js';

const stroke = { c: 'red', w: 4, p: [[0, 10], [0.5, 20], [1, 10]] };

test('keeps strokes in the note as they are', () => {
    const doc = getSchema(schemaExtensions).nodeFromJSON({
        type: 'doc',
        content: [{ type: 'drawing', attrs: { strokes: [stroke] } }],
    });

    assert.deepEqual(doc.toJSON().content[0].attrs.strokes, [stroke]);
});

test('exports a drawing as a marker', () => {
    const content = [{ type: 'drawing', attrs: { strokes: [stroke] } }];

    assert.equal(toMarkdown({ title: 'T', doc: { content } }), '# T\n\n*[drawing]*\n');
});

test('scales x with the width and leaves y in pixels', () => {
    assert.equal(pathData(stroke.p, 200), 'M0.0 10.0Q100.0 20.0 150.0 15.0L200.0 10.0');
    assert.equal(pathData(stroke.p, 400), 'M0.0 10.0Q200.0 20.0 300.0 15.0L400.0 10.0');
    assert.equal(pathData([[0.5, 5]], 100), 'M50.0 5.0h.01');
});

test('finds the stroke under the eraser', () => {
    assert.equal(strokeAt([stroke], [0.52, 25], 200), 0);
    assert.equal(strokeAt([stroke], [0.25, 80], 200), -1);
});

test('drops malformed strokes', () => {
    const bad = [null, { ...stroke, c: 'url(x)' }, { ...stroke, c: 'toString' }, { ...stroke, w: '4' }, { ...stroke, p: [[0, 'a']] }, { ...stroke, p: [] }];

    assert.deepEqual(cleanStrokes([...bad, stroke]), [stroke]);
    assert.deepEqual(cleanStrokes('nope'), []);
});
