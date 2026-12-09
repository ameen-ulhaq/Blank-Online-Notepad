import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countWords, docText, formatDate, greeting } from '../../resources/js/text.js';

const doc = {
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Hel' }, { type: 'text', text: 'lo there' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'again' }] },
    ],
};

test('joins marked text within a block and separates blocks', () => {
    assert.equal(docText(doc), 'Hello there again');
    assert.equal(countWords(docText(doc)), 3);
});

test('treats a line break as a word boundary', () => {
    const content = [{ type: 'text', text: 'one' }, { type: 'hardBreak' }, { type: 'text', text: 'two' }];

    assert.equal(countWords(docText({ type: 'paragraph', content })), 2);
});

test("shows a time for today and a date for older notes", () => {
    const now = new Date(2026, 5, 15, 18, 0);

    assert.match(formatDate(new Date(2026, 5, 15, 9, 5).getTime(), now), /9.05/);
    assert.match(formatDate(new Date(2026, 4, 2).getTime(), now), /May/);
});

test('greets by time of day', () => {
    assert.match(greeting(2), /^Still up\?/);
    assert.match(greeting(9), /^Good morning\./);
    assert.match(greeting(14), /^Good afternoon\./);
    assert.match(greeting(20), /^Good evening\./);
});
