import { Extension } from '@tiptap/core';
import { Plugin, TextSelection } from '@tiptap/pm/state';

/** The floating bar over selected text. Buttons carry the mark in data-mark. */
export const SelectionToolbar = Extension.create({
    name: 'selectionToolbar',

    addOptions: () => ({ element: null }),

    addProseMirrorPlugins() {
        const { editor } = this;
        const { element } = this.options;

        return [
            new Plugin({
                view: (view) => {
                    const hide = () => (element.hidden = true);

                    const update = () => {
                        const { selection, doc } = view.state;
                        const focused = view.hasFocus() || element.contains(document.activeElement);

                        if (
                            !focused ||
                            !(selection instanceof TextSelection) ||
                            selection.$from.parent.type.spec.code ||
                            !doc.textBetween(selection.from, selection.to, ' ').trim()
                        ) {
                            return hide();
                        }

                        const start = view.coordsAtPos(selection.from);
                        const end = view.coordsAtPos(selection.to, -1);
                        const middle =
                            start.top === end.top
                                ? (start.left + end.right) / 2
                                : (view.dom.getBoundingClientRect().left + view.dom.getBoundingClientRect().right) / 2;

                        element.hidden = false;
                        element.style.left = `${Math.max(80, Math.min(innerWidth - 80, middle))}px`;
                        element.style.top = `${start.top - 8}px`;
                        for (const button of element.querySelectorAll('[data-mark]')) {
                            button.setAttribute('aria-pressed', String(editor.isActive(button.dataset.mark)));
                        }
                    };

                    const keepFocus = (event) => event.preventDefault();
                    const toggle = (event) => {
                        const button = event.target.closest('[data-mark]');
                        if (button) editor.chain().focus().toggleMark(button.dataset.mark).run();
                    };
                    const blur = (event) => {
                        if (!element.contains(event.relatedTarget)) hide();
                    };

                    element.addEventListener('mousedown', keepFocus);
                    element.addEventListener('click', toggle);
                    view.dom.addEventListener('blur', blur);
                    view.dom.addEventListener('focus', update);
                    document.addEventListener('scroll', update, true);

                    return {
                        update,
                        destroy() {
                            hide();
                            element.removeEventListener('mousedown', keepFocus);
                            element.removeEventListener('click', toggle);
                            view.dom.removeEventListener('blur', blur);
                            view.dom.removeEventListener('focus', update);
                            document.removeEventListener('scroll', update, true);
                        },
                    };
                },
            }),
        ];
    },
});
