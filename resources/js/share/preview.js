import { Editor } from '@tiptap/core';
import { schemaExtensions } from '../editor/schema.js';

/**
 * Shows a shared document read-only. It is drawn from the schema, node by node:
 * no HTML from the link ever reaches the page.
 *
 * @returns {() => void} Removes the preview.
 */
export function createPreview(element, doc) {
    const editor = new Editor({
        element,
        injectCSS: false,
        editable: false,
        extensions: schemaExtensions,
        content: doc,
        editorProps: { attributes: { 'aria-label': 'Shared note preview', tabindex: '0' } },
    });
    element.querySelectorAll('input[type=checkbox]').forEach((box) => (box.disabled = true));

    return () => {
        editor.destroy();
        element.textContent = '';
    };
}
