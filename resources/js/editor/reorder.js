// A note as the prototype saw it: a flat run of rows, where each list item is a
// row of its own. Moving a row can then split or join lists without special cases.

const isList = (type) => type === 'bulletList' || type === 'orderedList' || type === 'taskList';

export function toRows(content = []) {
    return content.flatMap((node) =>
        isList(node.type)
            ? node.content.map((item) => ({ node: item, list: { type: node.type, attrs: node.attrs } }))
            : [{ node, list: null }],
    );
}

export function fromRows(rows) {
    const content = [];

    for (const { node, list } of rows) {
        const last = content.at(-1);

        if (!list) content.push(node);
        else if (last?.type === list.type) last.content.push(node);
        else content.push({ type: list.type, ...(list.attrs && { attrs: list.attrs }), content: [node] });
    }

    return content;
}

/**
 * Moves row `from` so that it sits before the row now at `to`.
 * `to` may equal the number of rows, meaning the end.
 */
export function moveRow(content, from, to) {
    const rows = toRows(content);
    if (from < 0 || from >= rows.length || to < 0 || to > rows.length || to === from || to === from + 1) return content;

    const [row] = rows.splice(from, 1);
    rows.splice(to > from ? to - 1 : to, 0, row);

    return fromRows(rows);
}
