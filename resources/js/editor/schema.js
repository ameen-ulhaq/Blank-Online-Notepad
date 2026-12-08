// Imported one by one, from each extension's own entry point: the starter kit and
// the package roots would also bundle extensions that are never used.
import Blockquote from '@tiptap/extension-blockquote';
import Bold from '@tiptap/extension-bold';
import Code from '@tiptap/extension-code';
import CodeBlock from '@tiptap/extension-code-block';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Heading from '@tiptap/extension-heading';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Italic from '@tiptap/extension-italic';
import { BulletList } from '@tiptap/extension-list/bullet-list';
import { ListItem } from '@tiptap/extension-list/item';
import { ListKeymap } from '@tiptap/extension-list/keymap';
import { OrderedList } from '@tiptap/extension-list/ordered-list';
import { TaskItem } from '@tiptap/extension-list/task-item';
import { TaskList } from '@tiptap/extension-list/task-list';
import Paragraph from '@tiptap/extension-paragraph';
import Strike from '@tiptap/extension-strike';
import Text from '@tiptap/extension-text';
import { Dropcursor } from '@tiptap/extensions/drop-cursor';
import { Gapcursor } from '@tiptap/extensions/gap-cursor';
import { UndoRedo } from '@tiptap/extensions/undo-redo';
import { Drawing } from './drawing/node.js';

/**
 * A "Heading 1" block must not be an <h1>: the page's one h1 belongs to the
 * content section. On screen each level sits one step down. Copied HTML keeps
 * the real level, because renderHTML is unchanged.
 */
const NoteHeading = Heading.extend({
    addNodeView() {
        return ({ node }) => {
            const level = node.attrs.level;
            const dom = document.createElement(`h${level + 1}`);
            dom.dataset.level = String(level);

            return { dom, contentDOM: dom, update: (next) => next.type.name === 'heading' && next.attrs.level === level };
        };
    },
});

// Arrow keys step over a divider instead of selecting it, as in the prototype.
const Divider = HorizontalRule.extend({ selectable: false });

/** The nodes and marks a note can hold. Needs no DOM, so tests can use it. */
export const schemaExtensions = [
    Document,
    Paragraph,
    Text,
    Bold,
    Italic,
    Strike,
    Code,
    HardBreak,
    Blockquote,
    CodeBlock.configure({ enableTabIndentation: true, tabSize: 2, HTMLAttributes: { spellcheck: 'false' } }),
    NoteHeading.configure({ levels: [1, 2, 3] }),
    Divider,
    Drawing,
    BulletList,
    OrderedList,
    ListItem,
    ListKeymap,
    TaskList,
    TaskItem.configure({
        nested: true,
        a11y: { checkboxLabel: (node) => `Done: ${node.textContent || 'empty to-do'}` },
    }),
    Dropcursor,
    Gapcursor,
    UndoRedo,
];
