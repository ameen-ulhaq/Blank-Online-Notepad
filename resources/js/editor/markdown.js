// Markdown in and out, on Tiptap JSON. Line-based like the prototype: every
// non-empty line of pasted text is its own block.

const INLINE = [
    { pattern: /`([^`]+)`/, mark: 'code' },
    { pattern: /\*\*(?=\S)([\s\S]*?\S)\*\*/, mark: 'bold' },
    { pattern: /(?<!\w)__(?=\S)([\s\S]*?\S)__(?!\w)/, mark: 'bold' },
    { pattern: /~~(?=\S)([\s\S]*?\S)~~/, mark: 'strike' },
    // Not inside a word, so "2*3*4" and snake_case stay as typed.
    { pattern: /(?<![\w*])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?![\w*])/, mark: 'italic' },
    { pattern: /(?<!\w)_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/, mark: 'italic' },
];

const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+#-]*)\s*$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const DIVIDER = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?(.*)$/;
const ITEM = /^(\s*)(?:(?:[-*+]\s+)?\[([ xX]?)\]|([-*+])|(\d{1,9})[.)])\s+(.*)$/;

function parseInline(text, marks = []) {
    if (!text) return [];

    let first = null;
    for (const rule of INLINE) {
        const match = rule.pattern.exec(text);
        if (match && (!first || match.index < first.match.index)) first = { ...rule, match };
    }

    const plain = (value) => (value ? [{ type: 'text', text: value, ...(marks.length && { marks }) }] : []);
    if (!first) return plain(text);

    const { match, mark } = first;
    const inner =
        mark === 'code'
            ? // Inline code carries no other formatting.
              [{ type: 'text', text: match[1], marks: [{ type: 'code' }] }]
            : parseInline(match[1], [...marks, { type: mark }]);

    return [...plain(text.slice(0, match.index)), ...inner, ...parseInline(text.slice(match.index + match[0].length), marks)];
}

function block(type, text, attrs) {
    const content = parseInline(text);

    return { type, ...(attrs && { attrs }), ...(content.length && { content }) };
}

function readItem(line) {
    const match = ITEM.exec(line);
    if (!match) return null;

    const [, indent, box, bullet, number, text] = match;
    const list = box !== undefined ? 'taskList' : bullet ? 'bulletList' : 'orderedList';

    return { indent: indent.length, list, checked: box?.toLowerCase() === 'x', start: Number(number ?? 1), text };
}

/** Builds lists from consecutive items; deeper indentation nests. */
function buildLists(items) {
    const lists = [];

    for (let i = 0; i < items.length; ) {
        const item = items[i];
        let end = i + 1;
        while (end < items.length && items[end].indent > item.indent) end++;

        let list = lists.at(-1);
        if (list?.type !== item.list) {
            list = { type: item.list, content: [] };
            if (item.list === 'orderedList' && item.start !== 1) list.attrs = { start: item.start };
            lists.push(list);
        }

        list.content.push({
            type: item.list === 'taskList' ? 'taskItem' : 'listItem',
            ...(item.list === 'taskList' && { attrs: { checked: item.checked } }),
            content: [block('paragraph', item.text), ...buildLists(items.slice(i + 1, end))],
        });
        i = end;
    }

    return lists;
}

/** @returns {object[]} Block nodes. */
export function parseMarkdown(markdown) {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    const nodes = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let match;

        if (!line.trim()) continue;

        if ((match = FENCE.exec(line))) {
            const [, fence, language] = match;
            const code = [];
            while (++i < lines.length && !lines[i].trim().startsWith(fence)) code.push(lines[i]);
            const text = code.join('\n');
            nodes.push({
                type: 'codeBlock',
                attrs: { language: language || null },
                ...(text && { content: [{ type: 'text', text }] }),
            });
        } else if ((match = HEADING.exec(line))) {
            nodes.push(block('heading', match[2], { level: Math.min(match[1].length, 3) }));
        } else if (DIVIDER.test(line)) {
            nodes.push({ type: 'horizontalRule' });
        } else if (QUOTE.test(line)) {
            const quoted = [];
            for (; i < lines.length && QUOTE.test(lines[i]); i++) quoted.push(QUOTE.exec(lines[i])[1]);
            i--;
            const content = parseMarkdown(quoted.join('\n'));
            nodes.push({ type: 'blockquote', content: content.length ? content : [{ type: 'paragraph' }] });
        } else if (readItem(line)) {
            const items = [];
            for (; i < lines.length; i++) {
                const item = readItem(lines[i]);
                if (item) items.push(item);
                // A blank line between two items does not end the list.
                else if (lines[i].trim() || !readItem(lines[i + 1] ?? '')) break;
            }
            i--;
            nodes.push(...buildLists(items));
        } else {
            nodes.push(block('paragraph', line));
        }
    }

    return nodes;
}

/**
 * Whether pasted text should be read as Markdown. Rich HTML wins, because it
 * already says what the blocks are.
 */
export function shouldParseMarkdown(text, html = '') {
    if (html.includes('data-pm-slice')) return false;
    if (/<(h[1-6]|ul|ol|blockquote|pre|table|strong|em|b|i|s|del|code|a)[\s>]/i.test(html)) return false;

    const marked = text
        .split('\n')
        .some((line) => FENCE.test(line) || HEADING.test(line) || DIVIDER.test(line) || QUOTE.test(line) || ITEM.test(line));

    return marked || (!html && text.includes('\n'));
}

/* writing */

const WRAPPERS = { bold: '**', italic: '*', strike: '~~' };

function writeInline(nodes = [], marks = Object.keys(WRAPPERS)) {
    const [mark, ...rest] = marks;

    if (!mark) {
        return nodes
            .map((node) => {
                if (node.type === 'hardBreak') return '\n';
                const text = node.text ?? '';

                return node.marks?.some((m) => m.type === 'code') ? `\`${text}\`` : text;
            })
            .join('');
    }

    const has = (node) => Boolean(node.marks?.some((m) => m.type === mark));
    let out = '';

    // Neighbouring runs with the same mark share one pair of delimiters.
    for (let start = 0, end; start < nodes.length; start = end) {
        for (end = start + 1; end < nodes.length && has(nodes[end]) === has(nodes[start]); end++);

        const inner = writeInline(nodes.slice(start, end), rest);
        if (!has(nodes[start])) {
            out += inner;
            continue;
        }
        const [, before, body, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
        out += body ? `${before}${WRAPPERS[mark]}${body}${WRAPPERS[mark]}${after}` : inner;
    }

    return out;
}

const indent = (text, prefix) => text.replace(/\n(?=.)/g, `\n${prefix}`);

function writeBlock(node) {
    switch (node.type) {
        case 'heading':
            return `${'#'.repeat(node.attrs.level)} ${writeInline(node.content).replace(/\n/g, ' ')}`;
        case 'horizontalRule':
            return '---';
        case 'drawing':
            return '*[drawing]*';
        case 'codeBlock': {
            const code = (node.content ?? []).map((child) => child.text).join('');
            const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((run) => run[0].length + 1)));

            return `${fence}${node.attrs?.language ?? ''}\n${code}\n${fence}`;
        }
        case 'blockquote':
            return writeBlocks(node.content)
                .split('\n')
                .map((line) => (line ? `> ${line}` : '>'))
                .join('\n');
        case 'bulletList':
        case 'orderedList':
        case 'taskList':
            return (node.content ?? [])
                .map((item, i) => {
                    const marker =
                        node.type === 'orderedList'
                            ? `${(node.attrs?.start ?? 1) + i}. `
                            : node.type === 'taskList'
                              ? `- [${item.attrs?.checked ? 'x' : ' '}] `
                              : '- ';
                    const width = ' '.repeat(node.type === 'orderedList' ? marker.length : 2);
                    const [first, ...others] = item.content ?? [];
                    const nested = others.map((child) => `\n${width}${indent(writeBlock(child), width)}`).join('');

                    return `${marker}${indent(writeInline(first?.content), width)}${nested}`;
                })
                .join('\n');
        default:
            return writeInline(node.content);
    }
}

function writeBlocks(nodes = []) {
    let out = '';
    let previous = null;

    for (const node of nodes) {
        const text = writeBlock(node);
        if (!text) continue;

        const sameList = previous === node.type && node.type.endsWith('List');
        out += previous ? `${sameList ? '\n' : '\n\n'}${text}` : text;
        previous = node.type;
    }

    return out;
}

/** The title and body as Markdown. */
export function toMarkdown(note) {
    const title = note.title ? `# ${note.title}\n\n` : '';

    return `${(title + writeBlocks(note.doc?.content)).trimEnd()}\n`;
}
