import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { deflateSync, inflateSync } from 'node:zlib';
import { getSchema } from '@tiptap/core';
import { parseMarkdown } from '../../resources/js/editor/markdown.js';
import { schemaExtensions } from '../../resources/js/editor/schema.js';
import { JSON_MAX, LINK_MAX, LINK_WARN, pack } from '../../resources/js/share/codec.js';
import { createShareLink, readShareToken } from '../../resources/js/share/link.js';
import { LIMITS } from '../../resources/js/share/payload.js';
import { createNote } from '../../resources/js/store/note-store.js';

const schema = getSchema(schemaExtensions);
const fits = (doc) => {
    try {
        schema.nodeFromJSON(doc).check();

        return true;
    } catch {
        return false;
    }
};

const BASE = 'https://blank.test/';
const tokenOf = (url) => url.slice(`${BASE}#n-`.length);
const noteWith = (content, title = 'Shared') => createNote({ title, doc: { type: 'doc', content } });
const link = (note, view = 'plain') => createShareLink(note, view, BASE, fits);
const read = (token) => readShareToken(token, fits);
/** A token for any payload at all, as someone hand-crafting a link could make. */
const forge = (payload) => pack(JSON.stringify(payload));
const refuses = (token, message = /damaged or incomplete|too large/) =>
    assert.rejects(read(token), (error) => error.name === 'ShareError' && message.test(error.message));

const paragraph = (text, marks) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(marks && { marks }) }] });
const stroke = { c: 'red', w: 4, p: [[0.1, 20], [0.52345, 61.5]] };
const drawing = (strokes) => ({ type: 'drawing', attrs: { strokes } });

/** Random, so that compression cannot shrink it away. */
const noise = (length) =>
    Array.from(crypto.getRandomValues(new Uint8Array(length)), (byte) => String.fromCharCode(33 + (byte % 94))).join('');

describe('round trip', () => {
    const cases = {
        text: parseMarkdown('# Title\nSome **bold**, *italic*, ~~struck~~ and `code`\n> quoted\n---\n1. one\n- two'),
        checklist: parseMarkdown('- [x] done\n- [ ] open\n  - [x] nested'),
        code: parseMarkdown('```php\nRoute::view(\'/\', \'notepad\');\n\n    <b>not html</b>\n```'),
        drawing: [paragraph('above'), drawing([stroke, { c: 'ink', w: 8, p: [[1.02, -3]] }]), paragraph('below')],
    };

    for (const [name, content] of Object.entries(cases)) {
        test(name, async () => {
            const note = noteWith(content);
            const { ok, url } = await link(note, 'nb');
            assert.equal(ok, true);

            const shared = await read(tokenOf(url));
            assert.equal(shared.title, 'Shared');
            assert.equal(shared.view, 'nb');
            // As the editor would hold both, with every default filled in.
            assert.deepEqual(schema.nodeFromJSON(shared.doc).toJSON(), schema.nodeFromJSON(note.doc).toJSON());
        });
    }

    test('unicode and emoji', async () => {
        const title = 'Café — 日本語 — العربية — 👩‍👩‍👧 🎉';
        const { url } = await link(noteWith([paragraph('naïve ✓ 𝔘𝔫𝔦𝔠𝔬𝔡𝔢')], title));
        const shared = await read(tokenOf(url));

        assert.equal(shared.title, title);
        assert.equal(shared.doc.content[0].content[0].text, 'naïve ✓ 𝔘𝔫𝔦𝔠𝔬𝔡𝔢');
    });

    test('the payload is a deflated, versioned object in base64url', async () => {
        const { url } = await link(noteWith([paragraph('hi')]));
        const token = tokenOf(url);

        assert.match(token, /^[A-Za-z0-9_-]{17,}$/);
        assert.deepEqual(JSON.parse(inflateSync(Buffer.from(token, 'base64url'))), {
            v: 1,
            title: 'Shared',
            blocks: [paragraph('hi')],
            view: 'plain',
        });
    });

    test('without CompressionStream the link is plain base64url, and still opens', async () => {
        const original = globalThis.CompressionStream;
        globalThis.CompressionStream = undefined;
        try {
            const { url } = await link(noteWith([paragraph('no compression 🎈')]));
            assert.equal(JSON.parse(Buffer.from(tokenOf(url), 'base64url')).v, 1);
            assert.equal((await read(tokenOf(url))).doc.content[0].content[0].text, 'no compression 🎈');
        } finally {
            globalThis.CompressionStream = original;
        }
    });
});

describe('size', () => {
    test('a short note is neither long nor refused', async () => {
        const result = await link(noteWith([paragraph('hi')]));

        assert.deepEqual([result.ok, result.long, result.size], [true, false, result.url.length]);
    });

    test('warns above 8 KB', async () => {
        const result = await link(noteWith([paragraph(noise(12_000))]));

        assert.ok(result.size > LINK_WARN && result.size < LINK_MAX);
        assert.deepEqual([result.ok, result.long], [true, true]);
    });

    test('refuses above 32 KB, saying how big it was', async () => {
        const result = await link(noteWith([paragraph(noise(60_000))]));

        assert.equal(result.ok, false);
        assert.equal(result.url, '');
        assert.ok(result.size > LINK_MAX);
    });

    test('refuses what the other end would not open', async () => {
        const many = Array.from({ length: LIMITS.strokes + 1 }, () => stroke);

        assert.equal((await link(noteWith([drawing(many)]))).ok, false);
        assert.equal((await link(noteWith([paragraph('a'.repeat(JSON_MAX))]))).ok, false);
    });

    test('counts drawings', async () => {
        assert.equal((await link(noteWith([drawing([stroke]), drawing([])]))).drawings, 2);
    });
});

describe('hostile and broken links', () => {
    const valid = async () => tokenOf((await link(noteWith([paragraph('a note worth keeping, twice over')]))).url);
    const payload = (blocks, fields = {}) => ({ v: 1, title: 'x', blocks, view: 'plain', ...fields });

    test('tampered', async () => {
        const token = await valid();
        const middle = Math.floor(token.length / 2);
        const other = token[middle] === 'A' ? 'B' : 'A';

        await refuses(token.slice(0, middle) + other + token.slice(middle + 1));
        await refuses(`${token}).`);
        await refuses('!'.repeat(40));
        await refuses(Buffer.from('{"v":1,"title":').toString('base64url'));
    });

    test('truncated', async () => {
        const token = await valid();

        for (const length of [1, 18, Math.floor(token.length / 2), token.length - 3]) await refuses(token.slice(0, length));
    });

    test('huge, whether the link or what it unpacks to', async () => {
        await refuses('A'.repeat(LINK_MAX + 1), /too large/);

        const bomb = deflateSync(JSON.stringify(payload([paragraph('0'.repeat(20 * JSON_MAX))]))).toString('base64url');
        assert.ok(bomb.length < LINK_MAX);
        await refuses(bomb, /too large/);
    });

    test('not a payload, or from another version', async () => {
        for (const data of [null, [], 'text', { v: 1 }, payload('none'), payload([], { title: 7 })]) {
            await refuses(await forge(data));
        }
        await refuses(await forge(payload([paragraph('x')], { v: 2 })), /newer version/);
        await refuses(await forge(payload([paragraph('x')], { v: '1' })));
    });

    test('node and mark types off the list', async () => {
        const script = '<script>globalThis.pwned = 1</script>';

        for (const blocks of [
            [{ type: 'script', content: [{ type: 'text', text: 'alert(1)' }] }],
            [{ type: 'html', attrs: { html: script } }],
            [{ type: 'image', attrs: { src: 'x', onerror: 'alert(1)' } }],
            [{ type: 'table', content: [] }],
            [{ type: '__proto__' }],
            [{ type: 'constructor' }],
            [paragraph('click', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }])],
            [paragraph('click', [{ type: 'link', attrs: { href: 'data:text/html,x' } }])],
            [{ type: 'doc', content: [] }],
            [{ type: 'listItem', content: [paragraph('outside a list')] }],
            [{ type: 'paragraph', content: [paragraph('nested')] }],
        ]) {
            await refuses(await forge(payload(blocks)));
        }
    });

    test('markup and javascript: stay text; unknown attributes are dropped', async () => {
        const text = '<script>alert(1)</script><img src=x onerror=alert(1)> javascript:alert(1)';
        const shared = await read(
            await forge(
                payload([
                    { ...paragraph(text), attrs: { onclick: 'alert(1)', style: 'x' }, extra: true },
                    { type: 'heading', attrs: { level: '1><script>', id: 'x' }, content: [{ type: 'text', text: 'h' }] },
                    { type: 'codeBlock', attrs: { language: '"><script>' } },
                    { type: 'orderedList', attrs: { start: 'x', type: 'javascript:' }, content: [{ type: 'listItem', content: [paragraph('i')] }] },
                ]),
            ),
        );
        const [first, heading, code, list] = shared.doc.content;

        assert.deepEqual(first, paragraph(text));
        assert.deepEqual(heading.attrs, { level: 1 });
        assert.deepEqual(code.attrs, { language: null });
        assert.deepEqual(list.attrs, { start: 1, type: null });
    });

    test('strokes: colours and widths are clamped to the toolbar’s', async () => {
        const shared = await read(
            await forge(
                payload([
                    drawing([
                        { c: 'url(javascript:x)', w: 9999, p: [[0, 0]] },
                        { c: '__proto__', w: -5, p: [[0, 0]] },
                        { c: 'blue', w: 3.2, p: [[0, 0, 'extra']], onload: 'x' },
                    ]),
                ]),
            ),
        );

        assert.deepEqual(shared.doc.content[0].attrs.strokes, [
            { c: 'ink', w: 8, p: [[0, 0]] },
            { c: 'ink', w: 2, p: [[0, 0]] },
            { c: 'blue', w: 4, p: [[0, 0]] },
        ]);
    });

    test('strokes: anything but finite numbers, within the caps, is refused', async () => {
        const points = (p) => [drawing([{ ...stroke, p }])];

        for (const blocks of [
            [drawing('none')],
            [drawing([null])],
            [drawing([{ ...stroke, w: '4' }])],
            points([]),
            points([['0', 1]]),
            points([[0, null]]),
            points([[0]]),
            points([[0, 1e9]]),
            points(Array.from({ length: LIMITS.points + 1 }, () => [0, 0])),
            [drawing(Array.from({ length: LIMITS.strokes + 1 }, () => stroke))],
        ]) {
            await refuses(await forge(payload(blocks)));
        }
        // JSON has no Infinity, but a very large literal parses to it.
        await refuses(await pack('{"v":1,"title":"x","view":"plain","blocks":[{"type":"drawing","attrs":{"strokes":[{"c":"ink","w":4,"p":[[1e999,0]]}]}}]}'));
    });

    test('nesting too deep to walk', async () => {
        let block = paragraph('deep');
        for (let i = 0; i < 200; i++) block = { type: 'blockquote', content: [block] };

        await refuses(await forge(payload([block])));
    });
});
