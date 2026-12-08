// What a link carries: { v: 1, title, blocks, view }.
//
// A payload from a link is untrusted. It is never passed on: a new document is
// built here from the node types, marks and values on these lists, and anything
// else refuses the whole link. The editor's schema then checks how they nest.
// There is no link mark in the editor, so a link of any protocol is refused.

import { COLOURS } from '../editor/drawing/strokes.js';
import { damaged, ShareError } from './error.js';

export const VERSION = 1;

export const LIMITS = {
    title: 2000,
    depth: 40,
    nodes: 20_000,
    strokes: 1000, // In one drawing.
    points: 5000, // In one stroke.
    coordinate: 100_000,
};

const WIDTHS = [2, 4, 8];
const MARKS = ['bold', 'italic', 'strike', 'code'];

const integer = (value, min, max, otherwise) => (Number.isInteger(value) && value >= min && value <= max ? value : otherwise);

/** Each allowed node type, and the attributes it may keep. */
const NODES = {
    paragraph: null,
    blockquote: null,
    horizontalRule: null,
    hardBreak: null,
    bulletList: null,
    listItem: null,
    taskList: null,
    taskItem: (attrs) => ({ checked: attrs.checked === true }),
    heading: (attrs) => ({ level: integer(attrs.level, 1, 3, 1) }),
    orderedList: (attrs) => ({
        start: integer(attrs.start, 0, 1_000_000_000, 1),
        type: ['1', 'a', 'A', 'i', 'I'].includes(attrs.type) ? attrs.type : null,
    }),
    codeBlock: (attrs) => ({
        language: typeof attrs.language === 'string' && /^[\w+#-]{1,32}$/.test(attrs.language) ? attrs.language : null,
    }),
    drawing: (attrs) => ({ strokes: cleanSharedStrokes(attrs.strokes) }),
};

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

const coordinate = (value) => Number.isFinite(value) && Math.abs(value) <= LIMITS.coordinate;

/** The nearest width the toolbar offers. */
const width = (value) => WIDTHS.reduce((best, each) => (Math.abs(each - value) < Math.abs(best - value) ? each : best));

function cleanSharedStrokes(strokes = []) {
    if (!Array.isArray(strokes) || strokes.length > LIMITS.strokes) throw damaged();

    return strokes.map((stroke) => {
        const points = stroke?.p;
        if (!Array.isArray(points) || !points.length || points.length > LIMITS.points) throw damaged();
        if (!Number.isFinite(stroke.w)) throw damaged();

        return {
            c: typeof stroke.c === 'string' && Object.hasOwn(COLOURS, stroke.c) ? stroke.c : 'ink',
            w: width(stroke.w),
            p: points.map((point) => {
                if (!Array.isArray(point) || !coordinate(point[0]) || !coordinate(point[1])) throw damaged();

                return [point[0], point[1]];
            }),
        };
    });
}

function cleanText(node) {
    if (typeof node.text !== 'string' || !node.text) throw damaged();

    const marks = node.marks ?? [];
    if (!Array.isArray(marks) || marks.length > MARKS.length || !marks.every((mark) => MARKS.includes(mark?.type))) {
        throw damaged();
    }

    return { type: 'text', text: node.text, ...(marks.length && { marks: marks.map(({ type }) => ({ type })) }) };
}

function cleanNodes(nodes, depth, count) {
    if (!Array.isArray(nodes) || depth > LIMITS.depth) throw damaged();

    return nodes.map((node) => {
        if (!isObject(node) || ++count.nodes > LIMITS.nodes) throw damaged();
        if (node.type === 'text') return cleanText(node);
        if (typeof node.type !== 'string' || !Object.hasOwn(NODES, node.type)) throw damaged();

        const attrs = NODES[node.type]?.(isObject(node.attrs) ? node.attrs : {});

        return {
            type: node.type,
            ...(attrs && { attrs }),
            ...(node.content !== undefined && { content: cleanNodes(node.content, depth + 1, count) }),
        };
    });
}

/**
 * @param {unknown} data A parsed payload.
 * @param {(doc: object) => boolean} fits Whether the editor's schema accepts a document.
 * @returns {{ title: string, doc: object, view: 'plain'|'nb' }}
 */
export function readPayload(data, fits) {
    if (!isObject(data)) throw damaged();
    if (data.v !== VERSION) {
        if (Number.isInteger(data.v) && data.v > VERSION) {
            throw new ShareError('That link comes from a newer version of Blank. Reload the page and try again.');
        }
        throw damaged();
    }
    if (typeof data.title !== 'string' || data.title.length > LIMITS.title) throw damaged();

    const doc = { type: 'doc', content: cleanNodes(data.blocks, 1, { nodes: 0 }) };
    if (!fits(doc)) throw damaged();

    return { title: data.title.replace(/[\r\n]+/g, ' '), doc, view: data.view === 'nb' ? 'nb' : 'plain' };
}

/** @param {import('../store/note-store.js').Note} note */
export function writePayload(note, view) {
    return { v: VERSION, title: note.title, blocks: note.doc.content, view };
}
