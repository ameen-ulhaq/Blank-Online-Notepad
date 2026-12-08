// Stroke geometry, free of the DOM.

export const COLOURS = {
    ink: 'var(--ink)',
    red: 'var(--d-red)',
    blue: 'var(--d-blue)',
    green: 'var(--d-green)',
    amber: 'var(--d-amber)',
};

/** Drops anything that is not a well-formed stroke, such as from pasted HTML. */
export function cleanStrokes(strokes) {
    return (Array.isArray(strokes) ? strokes : []).filter(
        (stroke) =>
            stroke &&
            Object.hasOwn(COLOURS, stroke.c) &&
            Number.isFinite(stroke.w) &&
            Array.isArray(stroke.p) &&
            stroke.p.length > 0 &&
            stroke.p.every((point) => Number.isFinite(point?.[0]) && Number.isFinite(point?.[1])),
    );
}

/** An SVG path through the points, smoothed, for a box `width` pixels wide. */
export function pathData(points, width) {
    if (!points.length) return '';

    const scaled = points.map(([x, y]) => [x * width, y]);
    const at = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    let path = `M${at(...scaled[0])}`;

    if (scaled.length === 1) return `${path}h.01`; // A dot.

    for (let i = 1; i < scaled.length - 1; i++) {
        const [x, y] = scaled[i];
        path += `Q${at(x, y)} ${at((x + scaled[i + 1][0]) / 2, (y + scaled[i + 1][1]) / 2)}`;
    }

    return `${path}L${at(...scaled.at(-1))}`;
}

/** Index of the first stroke passing within 10px of the point, or -1. */
export function strokeAt(strokes, [x, y], width) {
    return strokes.findIndex((stroke) => stroke.p.some(([px, py]) => Math.hypot((px - x) * width, py - y) < 10));
}
