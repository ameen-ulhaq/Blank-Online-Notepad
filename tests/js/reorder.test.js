import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMarkdown, toMarkdown } from '../../resources/js/editor/markdown.js';
import { moveRow, toRows } from '../../resources/js/editor/reorder.js';

const move = (markdown, from, to) => toMarkdown({ title: '', doc: { content: moveRow(parseMarkdown(markdown), from, to) } });

test('counts each list item as a row', () => {
    assert.equal(toRows(parseMarkdown('a\n- b\n- c\n  - d\ne')).length, 4);
});

test('reorders blocks and list items', () => {
    assert.equal(move('a\nb\nc', 2, 0), 'c\n\na\n\nb\n');
    assert.equal(move('- a\n- b\n- c', 0, 3), '- b\n- c\n- a\n');
});

test('splits a list around a block and joins it again', () => {
    assert.equal(move('text\n- a\n- b', 0, 2), '- a\n\ntext\n\n- b\n');
    assert.equal(move('- a\n\ntext\n\n- b', 1, 3), '- a\n- b\n\ntext\n');
});

test('turns a moved item into its own list outside its list', () => {
    assert.equal(move('- [x] a\n- [ ] b\n\ntext', 0, 3), '- [ ] b\n\ntext\n\n- [x] a\n');
});

test('carries nested items with their parent', () => {
    assert.equal(move('- a\n  - child\n- b', 0, 2), '- b\n- a\n  - child\n');
});

test('ignores a move onto itself or out of range', () => {
    const content = parseMarkdown('a\nb');

    assert.equal(moveRow(content, 0, 1), content);
    assert.equal(moveRow(content, 5, 0), content);
});
