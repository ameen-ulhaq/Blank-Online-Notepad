/**
 * The ⋮⋮ handle and the drop line.
 *
 * @param {import('@tiptap/pm/view').EditorView} view
 * @param {object} rows Helpers from drag-handle.js.
 */
export function createGrip(view, { rowPositions, move, dragging }) {
    const host = view.dom.parentElement;

    const grip = document.createElement('span');
    grip.className = 'grip';
    grip.title = 'Drag to move (Alt+↑ / Alt+↓)';
    grip.textContent = '⋮⋮';
    grip.setAttribute('aria-hidden', 'true');

    const line = document.createElement('div');
    line.className = 'drop-line';
    host.append(grip, line);

    let hovered = null; // Row index under the pointer.
    let drag = null; // { from, to } while dragging.

    const rects = () => rowPositions(view.state.doc).map((pos) => view.nodeDOM(pos).getBoundingClientRect());

    const hide = () => {
        hovered = null;
        grip.classList.remove('show');
    };

    function hover(event) {
        if (drag) return;

        const box = host.getBoundingClientRect();
        if (event.clientX < box.left - 40 || event.clientX > box.right) return hide();

        const index = rects().findIndex((rect) => event.clientY >= rect.top && event.clientY < rect.bottom);
        if (index === -1) return hide();

        hovered = index;
        const element = view.nodeDOM(rowPositions(view.state.doc)[index]);
        const style = getComputedStyle(element);
        const rowTop = element.getBoundingClientRect().top - parseFloat(style.marginTop) - box.top;
        const notebook = document.documentElement.dataset.view === 'nb';
        const lineHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh'));
        grip.style.top = `${rowTop + (notebook ? (lineHeight - 24) / 2 : 4)}px`;
        grip.classList.add('show');
    }

    function down(event) {
        if (event.button !== 0 || hovered === null) return;

        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        drag = { from: hovered, to: null };
        view.dispatch(view.state.tr.setMeta(dragging, rowPositions(view.state.doc)[hovered]));
    }

    function over(event) {
        if (!drag) return;

        const rows = rects();
        let index = rows.findIndex((rect) => event.clientY < rect.bottom);
        if (index === -1) index = rows.length - 1;

        const rect = rows[index];
        const after = event.clientY > rect.top + rect.height / 2;
        drag.to = index === drag.from ? null : index + (after ? 1 : 0);

        line.classList.toggle('show', drag.to !== null);
        line.style.top = `${(after ? rect.bottom : rect.top) - host.getBoundingClientRect().top - 1}px`;
    }

    function up() {
        if (!drag) return;

        const { from, to } = drag;
        drag = null;
        line.classList.remove('show');
        view.dispatch(view.state.tr.setMeta(dragging, null));
        if (to !== null) {
            move(view, from, to);
            hide();
        }
    }

    document.addEventListener('mousemove', hover);
    grip.addEventListener('pointerdown', down);
    grip.addEventListener('pointermove', over);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);

    return {
        update(_view, previous) {
            if (!drag && previous.doc !== view.state.doc) hide();
        },
        destroy() {
            document.removeEventListener('mousemove', hover);
            grip.remove();
            line.remove();
        },
    };
}
