import { Editor } from '@tiptap/core';
import { EditorState, Selection, TextSelection } from '@tiptap/pm/state';
import { insertParagraph } from './commands.js';
import { DragHandle } from './drag-handle.js';
import { Keys } from './keymap.js';
import { MarkdownPaste } from './paste.js';
import { NotePlaceholder } from './placeholder.js';
import { schemaExtensions } from './schema.js';
import { SlashMenu } from './slash-menu.js';
import { SelectionToolbar } from './toolbar.js';

/**
 * @param {object} options
 * @param {HTMLElement} options.element Where the editor mounts.
 * @param {HTMLElement} options.menu The slash menu.
 * @param {HTMLElement} options.toolbar The selection toolbar.
 * @param {(doc: object) => void} options.onChange
 * @param {() => void} options.onExitTop
 * @param {(restore: () => void) => void} options.onDrawingDeleted
 */
export function createEditor({ element, menu, toolbar, onChange, onExitTop, onDrawingDeleted }) {
    const editor = new Editor({
        element,
        injectCSS: false,
        extensions: [
            ...schemaExtensions,
            NotePlaceholder,
            Keys.configure({ onExitTop }),
            SlashMenu.configure({ element: menu }),
            SelectionToolbar.configure({ element: toolbar }),
            DragHandle,
            MarkdownPaste,
        ],
        editorProps: {
            attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note body' },
        },
        onUpdate: () => onChange(editor.getJSON()),
    });

    editor.storage.drawing.onDelete = onDrawingDeleted;

    const select = (selection) => {
        editor.view.dispatch(editor.state.tr.setSelection(selection));
        editor.view.focus(); // Does not scroll.
    };

    return {
        /** Whether a document from outside, such as a backup, fits the schema. */
        accepts(doc) {
            try {
                editor.schema.nodeFromJSON(doc).check();

                return true;
            } catch {
                return false;
            }
        },
        /** Shows another note. A fresh state, so undo cannot reach the last one. */
        load(doc) {
            menu.hidden = true;
            toolbar.hidden = true;
            editor.view.updateState(
                EditorState.create({ doc: editor.schema.nodeFromJSON(doc), plugins: editor.state.plugins }),
            );
        },
        focusStart: () => select(Selection.atStart(editor.state.doc)),
        focusEnd: () => select(Selection.atEnd(editor.state.doc)),
        /** A click in the empty space under the note. */
        continueBelow() {
            const { doc } = editor.state;
            const last = doc.lastChild;

            if (last.type.name === 'paragraph' && !last.content.size) {
                select(TextSelection.create(doc, doc.content.size - 1));
            } else {
                insertParagraph(editor.view, doc.content.size);
                editor.view.focus();
            }
        },
    };
}
