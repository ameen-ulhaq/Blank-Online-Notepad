import { Placeholder } from '@tiptap/extensions/placeholder';

function textFor({ editor, node, pos }) {
    if (node.type.name === 'heading') return `Heading ${node.attrs.level}`;
    if (node.type.name === 'codeBlock') return 'Code';

    const parent = editor.state.doc.resolve(pos).parent.type.name;

    return { listItem: 'List item', taskItem: 'To-do', blockquote: 'Quote' }[parent] ?? "Type '/' for blocks";
}

export const NotePlaceholder = Placeholder.configure({ placeholder: textFor, includeChildren: true });
