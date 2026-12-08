/** Plain text of a Tiptap JSON node, with blocks separated by spaces. */
export function docText(node) {
    if (!node) return '';
    if (node.text) return node.text;

    const inline = node.content?.some((child) => child.type === 'text');

    return (node.content ?? []).map(docText).join(inline ? '' : ' ');
}

export function countWords(text) {
    return text.split(/\s+/).filter(Boolean).length;
}

/** The title and body as Markdown. Block formatting arrives with the editor. */
export function toMarkdown(note) {
    const title = note.title ? `# ${note.title}\n\n` : '';
    const body = (note.doc?.content ?? []).map(docText).filter(Boolean).join('\n\n');

    return `${(title + body).trimEnd()}\n`;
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
