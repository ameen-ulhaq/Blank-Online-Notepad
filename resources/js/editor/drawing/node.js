// The part of drawing that every page load needs: the node and an empty box.
// The canvas and its tools are fetched when a drawing is first shown.
import { mergeAttributes, Node } from '@tiptap/core';

/**
 * @typedef {object} Stroke
 * @property {'ink'|'red'|'blue'|'green'|'amber'} c
 * @property {number} w
 * @property {[number, number][]} p x is 0 to 1 across the box, y is in pixels.
 */

let canvas; // The loaded module.

function readStrokes(element) {
    try {
        const strokes = JSON.parse(element.getAttribute('data-strokes'));

        return Array.isArray(strokes) ? strokes : [];
    } catch {
        return [];
    }
}

export const Drawing = Node.create({
    name: 'drawing',
    group: 'block',
    atom: true,
    // Arrow keys pass over it, and typing can never replace it.
    selectable: false,

    addStorage: () => ({ onDelete: (_restore) => {} }),

    addAttributes: () => ({
        strokes: {
            default: [],
            parseHTML: readStrokes,
            renderHTML: ({ strokes }) => ({ 'data-strokes': JSON.stringify(strokes) }),
        },
    }),

    parseHTML: () => [{ tag: 'div[data-drawing]' }],

    renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes({ 'data-drawing': '' }, HTMLAttributes)],

    addNodeView() {
        return ({ node, getPos, editor }) => {
            const dom = document.createElement('div');
            dom.className = 'dr';
            dom.contentEditable = 'false';

            let current = node;
            let surface;
            let destroyed = false;

            const mount = () => {
                if (destroyed) return;
                dom.textContent = '';
                surface = canvas.mountDrawing(dom, current.attrs.strokes, {
                    readOnly: !editor.isEditable,
                    change: (strokes) => canvas.writeStrokes(editor, getPos(), strokes),
                    remove: () => canvas.removeDrawing(editor, getPos(), this.storage.onDelete),
                });
            };

            if (canvas) mount();
            else {
                import('./canvas.js').then(
                    (module) => {
                        canvas = module;
                        mount();
                    },
                    () => (dom.textContent = 'This drawing could not load. Reload the page to try again.'),
                );
            }

            return {
                dom,
                update(next) {
                    if (next.type !== current.type) return false;
                    current = next;
                    surface?.update(next.attrs.strokes);

                    return true;
                },
                // Pointer and key events in here belong to the drawing.
                stopEvent: () => true,
                ignoreMutation: () => true,
                destroy() {
                    destroyed = true;
                    surface?.destroy();
                },
            };
        };
    },
});
