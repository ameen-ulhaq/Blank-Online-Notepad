import { Extension, textblockTypeInputRule } from '@tiptap/core';
import { insertParagraph } from './commands.js';

const LIST_ITEMS = ['listItem', 'taskItem'];

const hasTextblock = (doc, from, to) => {
    let found = false;
    doc.nodesBetween(from, to, (node) => {
        found ||= node.isTextblock;

        return !found;
    });

    return found;
};

function backspaceAtStart(editor) {
    const { empty, $from } = editor.state.selection;
    if (!empty || $from.parentOffset > 0) return false;

    const type = $from.parent.type.name;
    if (type === 'heading' || (type === 'codeBlock' && !$from.parent.content.size)) return editor.commands.setParagraph();

    // Any other block turns back into plain text before it merges with the one above.
    const container = $from.node(-1);
    if (container && LIST_ITEMS.includes(container.type.name) && $from.index(-1) === 0) {
        return editor.commands.liftListItem(container.type.name);
    }
    if (container?.type.name === 'blockquote') return editor.commands.lift('blockquote');

    // A drawing is removed only with its own button, never by one stray key.
    return $from.pos === $from.start(1) && $from.doc.resolve($from.before(1)).nodeBefore?.type.name === 'drawing';
}

function deleteAtEnd(editor) {
    const { empty, $from } = editor.state.selection;
    if (!empty || !$from.depth || $from.parentOffset < $from.parent.content.size) return false;
    if (hasTextblock($from.doc, $from.after(), $from.after(1) - 1)) return false;

    return $from.doc.resolve($from.after(1)).nodeAfter?.type.name === 'drawing';
}

/**
 * The prototype's key behaviour where it differs from Tiptap's defaults.
 * `onExitTop` is called when the caret tries to leave the top of the note.
 */
export const Keys = Extension.create({
    name: 'noteKeys',
    priority: 1000,

    addOptions: () => ({ onExitTop: () => {} }),

    addInputRules() {
        // Tiptap waits for a space or Enter after the backticks; the prototype does not.
        return [textblockTypeInputRule({ find: /^```$/, type: this.editor.schema.nodes.codeBlock })];
    },

    addKeyboardShortcuts() {
        return {
            // Enter at the end of a quote continues in plain text.
            Enter: ({ editor }) => {
                const { $from } = editor.state.selection;
                if ($from.depth < 2 || $from.node(-1).type.name !== 'blockquote' || !$from.parent.content.size) return false;

                return editor.chain().splitBlock().lift('blockquote').run();
            },
            'Mod-Enter': ({ editor }) => {
                insertParagraph(editor.view, editor.state.selection.$from.after(1));

                return true;
            },
            Backspace: ({ editor }) => backspaceAtStart(editor),
            'Mod-Backspace': ({ editor }) => backspaceAtStart(editor),
            Delete: ({ editor }) => deleteAtEnd(editor),
            'Mod-Delete': ({ editor }) => deleteAtEnd(editor),
            ArrowUp: ({ editor }) => {
                const { empty, $from } = editor.state.selection;
                const atTop = empty && editor.view.endOfTextblock('up') && !hasTextblock($from.doc, 0, $from.before());
                if (atTop) this.options.onExitTop();

                return atTop;
            },
            ArrowDown: ({ editor }) => {
                const { empty, $from } = editor.state.selection;
                if (!empty || !editor.view.endOfTextblock('down')) return false;
                if (hasTextblock($from.doc, $from.after(), $from.doc.content.size)) return false;

                const emptyLine = $from.depth === 1 && $from.parent.type.name === 'paragraph' && !$from.parent.content.size;
                if (!emptyLine) insertParagraph(editor.view, editor.state.doc.content.size);

                return !emptyLine;
            },
        };
    },
});
