// The drawing surface and its toolbar, ported from the prototype.
import { closeHistory } from '@tiptap/pm/history';
import { cleanStrokes, COLOURS, pathData, strokeAt } from './strokes.js';

const SVG = 'http://www.w3.org/2000/svg';
const SIZES = [
    { width: 2, dot: 4, label: 'Thin' },
    { width: 4, dot: 7, label: 'Medium' },
    { width: 8, dot: 11, label: 'Thick' },
];

// The chosen tool is shared by every drawing on the page.
const tool = { name: 'pen', colour: 'ink', size: 4 };
const toolbars = new Set();

/* writing to the note */

export function writeStrokes(editor, pos, strokes) {
    // Each stroke is its own undo step.
    editor.view.dispatch(closeHistory(editor.state.tr.setNodeAttribute(pos, 'strokes', strokes)));
}

export function removeDrawing(editor, pos, onDelete) {
    const node = editor.state.doc.nodeAt(pos);
    editor.view.dispatch(closeHistory(editor.state.tr.delete(pos, pos + node.nodeSize)));

    onDelete(() => {
        const { doc, schema } = editor.state;
        const $at = doc.resolve(Math.min(pos, doc.content.size));
        // Between blocks, even if the note changed in the meantime.
        const at = $at.depth ? $at.before(1) : $at.pos;
        editor.view.dispatch(closeHistory(editor.state.tr.insert(at, schema.nodeFromJSON(node.toJSON()))));
    });
}

/* the surface */

function button(attributes, label, html = '') {
    const element = document.createElement('button');
    element.type = 'button';
    element.title = label;
    element.setAttribute('aria-label', label);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.innerHTML = html;

    return element;
}

const icon = (name) => `<svg class="i" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
const separator = () => Object.assign(document.createElement('span'), { className: 'sep' });

function buildToolbar() {
    const bar = document.createElement('div');
    bar.className = 'dt';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Drawing tools');

    const colours = Object.keys(COLOURS).map((name) => {
        const swatch = button({ class: 'cd', 'data-c': name }, `${name[0].toUpperCase()}${name.slice(1)}`);
        swatch.style.setProperty('--cc', COLOURS[name]);

        return swatch;
    });

    bar.append(
        button({ 'data-a': 'pen' }, 'Pen', icon('pen')),
        button({ 'data-a': 'eraser' }, 'Eraser', icon('eraser')),
        separator(),
        ...colours,
        separator(),
        ...SIZES.map(({ width, dot, label }) =>
            button({ class: 'sz', 'data-s': width }, `${label} line`, `<i style="width:${dot}px;height:${dot}px"></i>`),
        ),
        separator(),
        button({ 'data-a': 'undo' }, 'Undo last stroke', icon('undo')),
        button({ 'data-a': 'del' }, 'Delete drawing', icon('trash')),
    );

    return bar;
}

function paintTools(host) {
    host.classList.toggle('er', tool.name === 'eraser');

    for (const element of host.querySelectorAll('.dt button')) {
        const { a, c, s } = element.dataset;
        let on = null;
        if (a === 'pen' || a === 'eraser') on = tool.name === a;
        if (c) on = tool.name === 'pen' && tool.colour === c;
        if (s) on = tool.size === Number(s);
        if (on === null) continue;

        element.classList.toggle('on', on);
        element.setAttribute('aria-pressed', String(on));
    }
}

/**
 * @param {HTMLElement} host
 * @param {import('./node.js').Stroke[]} initial
 * @param {{ change: (strokes: object[]) => void, remove: () => void, readOnly?: boolean }} actions
 */
export function mountDrawing(host, initial, { change, remove, readOnly = false }) {
    let strokes = cleanStrokes(initial);
    let gesture = null; // The pointer currently drawing or erasing.

    const toolbar = buildToolbar();
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'dsvg');
    svg.setAttribute('role', 'img');
    if (!readOnly) host.append(toolbar);
    host.append(svg);

    const width = () => svg.getBoundingClientRect().width || 600;

    function path(stroke) {
        const element = document.createElementNS(SVG, 'path');
        element.style.stroke = COLOURS[stroke.c];
        element.setAttribute('stroke-width', stroke.w);
        element.setAttribute('d', pathData(stroke.p, width()));

        return element;
    }

    function paint() {
        svg.replaceChildren(...strokes.map(path));
        svg.setAttribute('aria-label', `Drawing with ${strokes.length} ${strokes.length === 1 ? 'stroke' : 'strokes'}`);
    }

    const point = (event) => {
        const box = svg.getBoundingClientRect();

        return [Number(((event.clientX - box.left) / box.width).toFixed(4)), Number((event.clientY - box.top).toFixed(1))];
    };

    function erase(at) {
        const index = strokeAt(strokes, at, width());
        if (index === -1) return;

        strokes = strokes.toSpliced(index, 1);
        gesture.erased = true;
        paint();
    }

    function down(event) {
        // A second finger is ignored while the first is drawing.
        if (gesture || event.button !== 0) return;

        event.preventDefault();
        svg.setPointerCapture(event.pointerId);
        gesture = { id: event.pointerId };

        if (tool.name === 'eraser') return erase(point(event));

        gesture.stroke = { c: tool.colour, w: tool.size, p: [point(event)] };
        gesture.element = path(gesture.stroke);
        svg.append(gesture.element);
    }

    function move(event) {
        if (gesture?.id !== event.pointerId) return;

        const events = event.getCoalescedEvents?.();
        for (const each of events?.length ? events : [event]) {
            const at = point(each);
            if (!gesture.stroke) {
                erase(at);
                continue;
            }
            const [x, y] = gesture.stroke.p.at(-1);
            if (Math.hypot((at[0] - x) * width(), at[1] - y) > 1.5) gesture.stroke.p.push(at);
        }
        gesture.element?.setAttribute('d', pathData(gesture.stroke.p, width()));
    }

    function up(event) {
        if (gesture?.id !== event.pointerId) return;

        const { stroke, erased } = gesture;
        gesture = null;
        if (stroke) strokes = [...strokes, stroke];
        if (stroke || erased) change(strokes);
    }

    toolbar.addEventListener('click', (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const { a, c, s } = target.dataset;

        if (a === 'pen' || a === 'eraser') tool.name = a;
        else if (c) Object.assign(tool, { name: 'pen', colour: c });
        else if (s) tool.size = Number(s);
        else if (a === 'del') return remove();
        else if (a === 'undo' && strokes.length) {
            strokes = strokes.slice(0, -1);
            paint();
            change(strokes);
        }

        toolbars.forEach(paintTools);
    });

    if (!readOnly) svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);

    // x is stored as a fraction, so strokes stretch with the box.
    const resize = new ResizeObserver(() => !gesture && paint());
    resize.observe(svg);

    if (!readOnly) {
        toolbars.add(host);
        paintTools(host);
    }
    paint();

    return {
        /** The note changed underneath, for example by undo. */
        update(next) {
            strokes = cleanStrokes(next);
            if (!gesture) paint();
        },
        destroy() {
            resize.disconnect();
            toolbars.delete(host);
        },
    };
}
