/**
 * Finds the --mute-text values: the shade of --mute closest to the original that
 * still reads at 4.5:1 on every surface text sits on. Run: node scripts/contrast.js
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const MINIMUM = 4.5;
export const SURFACES = ['bg', 'panel', 'paper', 'code', 'desk'];
// Translucent tints laid over --bg: the hovered and the selected note row.
export const TINTS = ['hover', 'active'];

const css = readFileSync(new URL('../resources/css/tokens.css', import.meta.url), 'utf8');

/** Every theme block in tokens.css, as a token map. */
export const themes = Object.fromEntries(
    [
        ['light', /^:root \{([^}]*)\}/m],
        ['dark', /^:root\[data-theme=dark\] \{([^}]*)\}/m],
        ['systemDark', /:root:not\(\[data-theme=light\]\) \{([^}]*)\}/],
    ].map(([name, pattern]) => {
        const body = pattern.exec(css)[1];

        return [name, Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => match.slice(1)))];
    }),
);

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

const toHex = (rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

function luminance(hex) {
    const [r, g, b] = channels(hex)
        .map((value) => value / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a, b) {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);

    return (high + 0.05) / (low + 0.05);
}

/** Composites an #rrggbbaa tint over an opaque colour. */
function over(tint, base) {
    const alpha = parseInt(tint.slice(7, 9), 16) / 255;
    const under = channels(base);

    return toHex(channels(tint).map((value, i) => value * alpha + under[i] * (1 - alpha)));
}

/** @returns {Record<string, string>} Surface name to opaque colour. */
export function surfaces(tokens) {
    return Object.fromEntries([
        ...SURFACES.map((name) => [name, tokens[name]]),
        ...TINTS.map((name) => [`${name} on bg`, over(tokens[name], tokens.bg)]),
    ]);
}

/** Moves --mute toward black or white one small step at a time until it passes. */
function nearestPassing(tokens, target) {
    const from = channels(tokens.mute);

    for (let step = 0; step <= 1000; step++) {
        const colour = toHex(from.map((value, i) => value + (channels(target)[i] - value) * (step / 1000)));

        if (Object.values(surfaces(tokens)).every((surface) => ratio(colour, surface) >= MINIMUM)) return colour;
    }

    throw new Error('No shade reaches the minimum.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    for (const [name, target] of [['light', '#000000'], ['dark', '#ffffff']]) {
        const tokens = themes[name];
        const value = nearestPassing(tokens, target);

        console.log(`${name}: --mute-text ${value} (--mute ${tokens.mute})`);
        for (const [surface, colour] of Object.entries(surfaces(tokens))) {
            console.log(`  ${surface.padEnd(14)} ${colour}  ${ratio(value, colour).toFixed(2)}`);
        }
    }
}
