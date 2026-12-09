/** Plain text of a Tiptap JSON node, with blocks separated by spaces. */
export function docText(node) {
    if (!node) return '';
    if (node.type === 'hardBreak') return '\n';
    if (node.text) return node.text;

    const inline = node.content?.some((child) => child.type === 'text' || child.type === 'hardBreak');

    return (node.content ?? []).map(docText).join(inline ? '' : ' ');
}

export function countWords(text) {
    return text.split(/\s+/).filter(Boolean).length;
}

/** Time for today's notes, otherwise a short date. */
export function formatDate(time, now = new Date()) {
    const date = new Date(time);

    return date.toDateString() === now.toDateString()
        ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function greeting(hour) {
    const hello = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.';

    return `${hello} Welcome to your notepad.`;
}
