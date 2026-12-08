/** The slash menu, in the prototype's order. */
export const BLOCKS = [
    { key: 'p', label: 'Text', glyph: 'Aa', hint: '', keys: 'text paragraph plain' },
    { key: 'h1', label: 'Heading 1', glyph: 'H1', hint: '#', keys: 'heading title h1' },
    { key: 'h2', label: 'Heading 2', glyph: 'H2', hint: '##', keys: 'heading h2 subtitle' },
    { key: 'h3', label: 'Heading 3', glyph: 'H3', hint: '###', keys: 'heading h3' },
    { key: 'ul', label: 'Bulleted list', glyph: '•', hint: '-', keys: 'bullet list ul' },
    { key: 'ol', label: 'Numbered list', glyph: '1.', hint: '1.', keys: 'number ordered list ol' },
    { key: 'todo', label: 'To-do', glyph: '☑', hint: '[]', keys: 'todo task checkbox checklist' },
    { key: 'quote', label: 'Quote', glyph: '“', hint: '>', keys: 'quote blockquote' },
    { key: 'code', label: 'Code', glyph: '</>', hint: '```', keys: 'code snippet pre' },
    { key: 'hr', label: 'Divider', glyph: '—', hint: '---', keys: 'divider line separator hr' },
    { key: 'draw', label: 'Drawing', glyph: '✎', hint: '/draw', keys: 'draw drawing sketch canvas pen doodle' },
];

export function filterBlocks(query) {
    const needle = query.toLowerCase();

    return BLOCKS.filter((block) => `${block.label} ${block.keys}`.toLowerCase().includes(needle));
}
