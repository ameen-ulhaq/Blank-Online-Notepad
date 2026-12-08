// Our own handle. Tiptap's extension is MIT but depends on the collaboration
// packages and Yjs, which a single-browser notepad has no use for.
import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { moveRow } from './reorder.js';

const dragging = new PluginKey('dragging');

/** Position of every movable row: top-level blocks, and each item of a list. */
function rowPositions(doc) {
    const rows = [];

    doc.forEach((node, pos) => {
        if (node.type.name.endsWith('List')) node.forEach((item, offset) => rows.push(pos + 1 + offset));
        else rows.push(pos);
    });

    return rows;
}

/** Moves a row and keeps the caret at the same place inside it. */
function move(view, from, to) {
    const { doc, schema, selection } = view.state;
    const content = doc.toJSON().content;
    const moved = moveRow(content, from, to);
    if (moved === content) return;

    const offset = selection.from - rowPositions(doc)[from];
    const inside = offset >= 0 && offset < doc.nodeAt(rowPositions(doc)[from]).nodeSize;

    const next = schema.nodeFromJSON({ type: 'doc', content: moved });
    const tr = view.state.tr.replaceWith(0, doc.content.size, next.content);
    const target = rowPositions(tr.doc)[to > from ? to - 1 : to];
    tr.setSelection(TextSelection.near(tr.doc.resolve(target + (inside ? offset : 1))));
    // A move is its own undo step, not part of the typing before or after it.
    view.dispatch(closeHistory(tr).scrollIntoView());
    view.dispatch(closeHistory(view.state.tr));
}

/**
 * The grip needs a pointer that can hover, so its code is fetched only for one.
 * The keyboard shortcuts below work either way.
 */
function gripView(view) {
    let grip;
    let destroyed = false;

    if (matchMedia('(hover: hover)').matches) {
        import('./grip.js').then(({ createGrip }) => {
            if (!destroyed) grip = createGrip(view, { rowPositions, move, dragging });
        });
    }

    return {
        update: (next, previous) => grip?.update(next, previous),
        destroy() {
            destroyed = true;
            grip?.destroy();
        },
    };
}

export const DragHandle = Extension.create({
    name: 'dragHandle',

    addKeyboardShortcuts() {
        // Reordering without a pointer.
        const nudge = (direction) => () => {
            const { view } = this.editor;
            const from = rowPositions(view.state.doc).findLastIndex((pos) => pos < view.state.selection.from);
            move(view, from, direction < 0 ? from - 1 : from + 2);

            return true;
        };

        return { 'Alt-ArrowUp': nudge(-1), 'Alt-ArrowDown': nudge(1) };
    },

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: dragging,
                state: {
                    init: () => null,
                    apply: (tr, value) => (tr.getMeta(dragging) !== undefined ? tr.getMeta(dragging) : tr.docChanged ? null : value),
                },
                props: {
                    decorations(state) {
                        const pos = dragging.getState(state);
                        if (pos === null) return null;
                        const node = state.doc.nodeAt(pos);

                        return DecorationSet.create(state.doc, [Decoration.node(pos, pos + node.nodeSize, { class: 'dragging' })]);
                    },
                },
                view: gripView,
            }),
        ];
    },
});
