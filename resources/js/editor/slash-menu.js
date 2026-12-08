import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { filterBlocks } from './blocks.js';
import { turnInto } from './commands.js';

const COMMAND = /^\/([a-z0-9 ]*)$/i;

function createMenu(editor, element) {
    let items = [];
    let selected = 0;

    const isOpen = () => !element.hidden;

    function close() {
        element.hidden = true;
        editor.view.dom.removeAttribute('aria-activedescendant');
        editor.view.dom.removeAttribute('aria-controls');
    }

    function render() {
        element.replaceChildren(
            ...items.map((item, i) => {
                const option = document.createElement('div');
                option.className = i === selected ? 'mi on' : 'mi';
                option.id = `slash-${item.key}`;
                option.dataset.key = item.key;
                option.setAttribute('role', 'option');
                option.setAttribute('aria-selected', String(i === selected));
                for (const [className, text] of [['gl', item.glyph], ['lb', item.label], ['ht', item.hint]]) {
                    const part = document.createElement('span');
                    part.className = className;
                    part.textContent = text;
                    if (className === 'gl') part.setAttribute('aria-hidden', 'true');
                    option.append(part);
                }

                return option;
            }),
        );
        element.hidden = false;
        editor.view.dom.setAttribute('aria-controls', element.id);
        editor.view.dom.setAttribute('aria-activedescendant', `slash-${items[selected].key}`);

        // Below the line, or above it when there is no room.
        const { $from } = editor.state.selection;
        const line = editor.view.nodeDOM($from.before()).getBoundingClientRect();
        const height = element.offsetHeight;
        let top = line.bottom + 4;
        if (top + height > innerHeight - 8) top = Math.max(8, line.top - height - 4);
        element.style.top = `${top}px`;
        element.style.left = `${Math.max(8, Math.min(line.left, innerWidth - element.offsetWidth - 8))}px`;
        element.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    }

    function pick(key) {
        close();
        turnInto(editor, key);
    }

    function check() {
        const { empty, $from } = editor.state.selection;
        const match = empty && !$from.parent.type.spec.code && COMMAND.exec($from.parent.textContent);
        items = match ? filterBlocks(match[1]) : [];
        selected = 0;

        if (items.length) render();
        else close();
    }

    function handleKey(event) {
        if (!isOpen()) return false;

        if (event.key === 'ArrowDown') selected = (selected + 1) % items.length;
        else if (event.key === 'ArrowUp') selected = (selected - 1 + items.length) % items.length;
        else if (event.key === 'Enter' || event.key === 'Tab') {
            pick(items[selected].key);
            return true;
        } else if (event.key === 'Escape') {
            close();
            return true;
        } else return false;

        render();

        return true;
    }

    const onMouseDown = (event) => {
        if (!element.contains(event.target)) return close();

        event.preventDefault(); // Keeps the caret in the note.
        const option = event.target.closest('.mi');
        if (option) pick(option.dataset.key);
    };
    document.addEventListener('mousedown', onMouseDown);

    return {
        isOpen,
        close,
        check,
        handleKey,
        destroy() {
            close();
            document.removeEventListener('mousedown', onMouseDown);
        },
    };
}

export const SlashMenu = Extension.create({
    name: 'slashMenu',
    // Ahead of the keymaps, so Enter and the arrows reach an open menu first.
    priority: 1100,

    addOptions: () => ({ element: null }),

    addProseMirrorPlugins() {
        const { editor } = this;
        const { element } = this.options;
        let menu;

        return [
            new Plugin({
                props: { handleKeyDown: (view, event) => menu?.handleKey(event) ?? false },
                view: () => {
                    menu = createMenu(editor, element);

                    return {
                        update(view, previous) {
                            // Opens only on typing, never just because the caret moved onto "/...".
                            if (previous.doc !== view.state.doc) {
                                if (view.hasFocus()) menu.check();
                                else menu.close();
                            } else if (!previous.selection.eq(view.state.selection)) menu.close();
                        },
                        destroy: () => menu.destroy(),
                    };
                },
            }),
        ];
    },
});
