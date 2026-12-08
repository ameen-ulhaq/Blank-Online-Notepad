import { TextSelection } from '@tiptap/pm/state';

/** Turns the current, emptied block into the chosen block type. */
export function turnInto(editor, key) {
    const { $from } = editor.state.selection;
    // clearNodes first lifts the block out of any list or quote.
    const chain = editor.chain().focus().deleteRange({ from: $from.start(), to: $from.end() }).clearNodes();

    const apply = {
        h1: () => chain.setHeading({ level: 1 }),
        h2: () => chain.setHeading({ level: 2 }),
        h3: () => chain.setHeading({ level: 3 }),
        ul: () => chain.toggleBulletList(),
        ol: () => chain.toggleOrderedList(),
        todo: () => chain.toggleTaskList(),
        quote: () => chain.toggleBlockquote(),
        code: () => chain.setCodeBlock(),
        hr: () => chain.command(({ tr, state }) => insertDividerBefore(tr, state.schema)),
    }[key];

    apply?.();
    chain.run();
}

/** Puts a divider above the empty paragraph that holds the caret, which stays put. */
function insertDividerBefore(tr, schema) {
    tr.insert(tr.selection.$from.before(), schema.nodes.horizontalRule.create());

    return true;
}

/** Adds an empty paragraph at `pos` and puts the caret in it. */
export function insertParagraph(view, pos) {
    const tr = view.state.tr.insert(pos, view.state.schema.nodes.paragraph.create());

    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView());
}
