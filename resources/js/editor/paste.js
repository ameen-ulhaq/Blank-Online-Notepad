import { Extension } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { parseMarkdown, shouldParseMarkdown } from './markdown.js';

/** Pasted Markdown becomes blocks. */
export const MarkdownPaste = Extension.create({
    name: 'markdownPaste',

    addProseMirrorPlugins() {
        return [
            new Plugin({
                props: {
                    handlePaste(view, event) {
                        const text = event.clipboardData?.getData('text/plain').replace(/\r\n?/g, '\n');
                        const html = event.clipboardData?.getData('text/html');
                        const { $from } = view.state.selection;

                        if (!text || $from.parent.type.spec.code || !shouldParseMarkdown(text, html)) return false;

                        const nodes = parseMarkdown(text);
                        if (!nodes.length) return false;

                        // Plain first and last lines join the text around the caret.
                        const openStart = nodes[0].type === 'paragraph' && $from.parent.content.size ? 1 : 0;
                        const openEnd = nodes.at(-1).type === 'paragraph' ? 1 : 0;
                        const slice = new Slice(Fragment.fromJSON(view.state.schema, nodes), openStart, openEnd);
                        view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());

                        return true;
                    },
                },
            }),
        ];
    },
});
