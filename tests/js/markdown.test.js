import { getSchema } from '@tiptap/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMarkdown, shouldParseMarkdown, toMarkdown } from '../../resources/js/editor/markdown.js';
import { schemaExtensions } from '../../resources/js/editor/schema.js';
import { welcomeDoc } from '../../resources/js/editor/seed.js';

const schema = getSchema(schemaExtensions);
const doc = (markdown) => ({ type: 'doc', content: parseMarkdown(markdown) });
const types = (markdown) => parseMarkdown(markdown).map((node) => node.type);

/** Throws if the JSON is not a document the editor accepts. */
const assertValid = (json) => schema.nodeFromJSON(json).check();

const SAMPLE = `# Title

## Sub

### Small

Plain with **bold**, *italic*, ~~gone~~ and \`code\`.

- one
- two
  - nested

1. first
2. second

- [x] done
- [ ] open

> quoted
> again

\`\`\`js
const a = 1;

# not a heading
\`\`\`

---`;

test('reads every block type into a valid document', () => {
    assert.deepEqual(types(SAMPLE), [
        'heading',
        'heading',
        'heading',
        'paragraph',
        'bulletList',
        'orderedList',
        'taskList',
        'blockquote',
        'codeBlock',
        'horizontalRule',
    ]);
    assertValid(doc(SAMPLE));
});

test('writes back what it read', () => {
    const written = toMarkdown({ title: '', doc: doc(SAMPLE) });

    assert.equal(written, `${SAMPLE.replace('> quoted\n> again', '> quoted\n>\n> again')}\n`);
    assert.deepEqual(doc(written), doc(SAMPLE));
});

test('puts the title first and skips empty lines', () => {
    const content = [{ type: 'paragraph' }, { type: 'paragraph', content: [{ type: 'text', text: 'Body' }] }];

    assert.equal(toMarkdown({ title: 'List', doc: { content } }), '# List\n\nBody\n');
    assert.equal(toMarkdown({ title: '', doc: { content: [{ type: 'paragraph' }] } }), '\n');
});

test('shares one pair of delimiters across neighbouring bold runs', () => {
    const bold = { type: 'bold' };
    const content = [
        {
            type: 'paragraph',
            content: [
                { type: 'text', text: 'a ', marks: [bold] },
                { type: 'text', text: 'b', marks: [bold, { type: 'italic' }] },
                { type: 'text', text: ' c' },
            ],
        },
    ];

    assert.equal(toMarkdown({ title: '', doc: { content } }), '**a *b*** c\n');
});

test('leaves arithmetic and snake_case alone', () => {
    const [node] = parseMarkdown('2*3*4 and some_var_name');

    assert.deepEqual(node.content, [{ type: 'text', text: '2*3*4 and some_var_name' }]);
});

test("accepts the prototype's [] to-do shorthand and ordered starts", () => {
    assert.deepEqual(types('[] a\n[x] b'), ['taskList']);
    assert.deepEqual(parseMarkdown('3. c')[0].attrs, { start: 3 });
});

test('reads pasted text as Markdown only when that helps', () => {
    assert.ok(shouldParseMarkdown('## Heading'));
    assert.ok(shouldParseMarkdown('line one\nline two'));
    assert.ok(shouldParseMarkdown('- a', '<div><span>- a</span></div>'));
    assert.ok(!shouldParseMarkdown('just words'));
    assert.ok(!shouldParseMarkdown('- a', '<ul><li>a</li></ul>'));
    assert.ok(!shouldParseMarkdown('- a', '<p data-pm-slice="1 1 []">a</p>'));
});

test('the welcome note is a valid document', () => {
    assertValid(welcomeDoc());
});
