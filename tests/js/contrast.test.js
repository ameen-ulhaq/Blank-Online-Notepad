import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MINIMUM, ratio, surfaces, themes } from '../../scripts/contrast.js';

const folder = new URL('../../resources/css/', import.meta.url);

/** Innermost CSS rules as [file, selector, declarations]. */
const rules = readdirSync(folder)
    .filter((file) => file.endsWith('.css'))
    .flatMap((file) => {
        const css = readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

        return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => [file, rule[1].trim(), rule[2]]);
    });

for (const [name, tokens] of Object.entries(themes)) {
    test(`--mute-text reads at ${MINIMUM}:1 on every surface (${name})`, () => {
        for (const [surface, colour] of Object.entries(surfaces(tokens))) {
            const actual = ratio(tokens['mute-text'], colour);

            assert.ok(actual >= MINIMUM, `${surface}: ${actual.toFixed(2)}:1`);
        }
    });
}

test('both dark theme blocks hold the same tokens', () => {
    assert.deepEqual(themes.systemDark, themes.dark);
});

test('--mute colours only icons', () => {
    // Add a selector here only if it draws an icon or a stroke, never text.
    const icons = ['.ib', '#state:hover', '#side .sf', '.item .x'];

    const others = rules
        .filter(([, , body]) => /(^|[;\s])color:\s*var\(--mute\)/.test(body))
        .filter(([, selector]) => !icons.includes(selector))
        .map(([file, selector]) => `${file}: ${selector}`);

    assert.deepEqual(others, [], 'Text must use --mute-text');
});

test('muted text is never faded further', () => {
    const faded = rules
        .filter(([, , body]) => body.includes('var(--mute-text)'))
        .filter(([, , body]) => /opacity:\s*0?\.\d/.test(body))
        .map(([file, selector]) => `${file}: ${selector}`);

    assert.deepEqual(faded, []);
});
