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

function createHandle(view) {
    const host = view.dom.parentElement;

    const grip = document.createElement('span');
    grip.className = 'grip';
    grip.title = 'Drag to move (Alt+↑ / Alt+↓)';
    grip.textContent = '⋮⋮';
    grip.setAttribute('aria-hidden', 'true');

    const line = document.createElement('div');
    line.className = 'drop-line';
    host.append(grip, line);

    let hovered = null; // Row index under the pointer.
    let drag = null; // { from, to } while dragging.

    const rects = () => rowPositions(view.state.doc).map((pos) => view.nodeDOM(pos).getBoundingClientRect());

    const hide = () => {
        hovered = null;
        grip.classList.remove('show');
    };

    function hover(event) {
        if (drag) return;

        const box = host.getBoundingClientRect();
        if (event.clientX < box.left - 40 || event.clientX > box.right) return hide();

        const index = rects().findIndex((rect) => event.clientY >= rect.top && event.clientY < rect.bottom);
        if (index === -1) return hide();

        hovered = index;
        const element = view.nodeDOM(rowPositions(view.state.doc)[index]);
        const style = getComputedStyle(element);
        const rowTop = element.getBoundingClientRect().top - parseFloat(style.marginTop) - box.top;
        const notebook = document.documentElement.dataset.view === 'nb';
        const lineHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh'));
        grip.style.top = `${rowTop + (notebook ? (lineHeight - 24) / 2 : 4)}px`;
        grip.classList.add('show');
    }

    function down(event) {
        if (event.button !== 0 || hovered === null) return;

        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        drag = { from: hovered, to: null };
        view.dispatch(view.state.tr.setMeta(dragging, rowPositions(view.state.doc)[hovered]));
    }

    function over(event) {
        if (!drag) return;

        const rows = rects();
        let index = rows.findIndex((rect) => event.clientY < rect.bottom);
        if (index === -1) index = rows.length - 1;

        const rect = rows[index];
        const after = event.clientY > rect.top + rect.height / 2;
        drag.to = index === drag.from ? null : index + (after ? 1 : 0);

        line.classList.toggle('show', drag.to !== null);
        line.style.top = `${(after ? rect.bottom : rect.top) - host.getBoundingClientRect().top - 1}px`;
    }

    function up() {
        if (!drag) return;

        const { from, to } = drag;
        drag = null;
        line.classList.remove('show');
        view.dispatch(view.state.tr.setMeta(dragging, null));
        if (to !== null) {
            move(view, from, to);
            hide();
        }
    }

    document.addEventListener('mousemove', hover);
    grip.addEventListener('pointerdown', down);
    grip.addEventListener('pointermove', over);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);

    return {
        update(_view, previous) {
            if (!drag && previous.doc !== view.state.doc) hide();
        },
        destroy() {
            document.removeEventListener('mousemove', hover);
            grip.remove();
            line.remove();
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
                view: createHandle,
            }),
        ];
    },
});
