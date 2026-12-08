/**
 * Finds the muted colours: the shades closest to the prototype's --mute that still
 * pass on every surface they sit on. --mute colours icons, --mute-text colours
 * text. Run: node scripts/contrast.js
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TEXT_SURFACES = ['bg', 'panel', 'paper', 'code', 'desk'];
// The notebook topbar sits on --desk, so icons need that one too.
export const ICON_SURFACES = ['bg', 'panel', 'paper', 'desk'];
// Translucent tints laid over --bg: the hovered and the selected note row.
const TINTS = ['hover', 'active'];

export const TEXT_MINIMUM = 4.5;
// WCAG asks 3:1 of icons. Light was moved to 3.1 for a margin; dark already passed 3.
export const ICON_MINIMUM = { light: 3.1, dark: 3 };

const PROTOTYPE_MUTE = { light: '#8a867d', dark: '#84817a' };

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
export function surfaces(tokens, names) {
    return Object.fromEntries([
        ...names.map((name) => [name, tokens[name]]),
        ...TINTS.map((name) => [`${name} on bg`, over(tokens[name], tokens.bg)]),
    ]);
}

/** Moves a colour toward black or white one small step at a time until it passes. */
function nearestPassing(start, target, backgrounds, minimum) {
    const from = channels(start);

    for (let step = 0; step <= 1000; step++) {
        const colour = toHex(from.map((value, i) => value + (channels(target)[i] - value) * (step / 1000)));

        if (Object.values(backgrounds).every((surface) => ratio(colour, surface) >= minimum)) return colour;
    }

    throw new Error('No shade reaches the minimum.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    for (const [name, target] of [['light', '#000000'], ['dark', '#ffffff']]) {
        const tokens = themes[name];

        for (const [token, names, minimum] of [
            ['mute', ICON_SURFACES, ICON_MINIMUM[name]],
            ['mute-text', TEXT_SURFACES, TEXT_MINIMUM],
        ]) {
            const backgrounds = surfaces(tokens, names);
            const value = nearestPassing(PROTOTYPE_MUTE[name], target, backgrounds, minimum);

            console.log(`${name}: --${token} ${value} (at least ${minimum}:1; tokens.css has ${tokens[token]})`);
            for (const [surface, colour] of Object.entries(backgrounds)) {
                console.log(`  ${surface.padEnd(14)} ${colour}  ${ratio(value, colour).toFixed(2)}`);
            }
        }
    }
}
