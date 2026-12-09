import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { GREETING_MS, hideGreeting } from '../../resources/js/greeting.js';

/** The part of `document` the greeting uses. */
function fakePage() {
    const listeners = new Map();

    return {
        addEventListener: (type, fn) => listeners.set(type, fn),
        removeEventListener: (type, fn) => listeners.get(type) === fn && listeners.delete(type),
        fire: (type) => listeners.get(type)?.(),
        get listening() {
            return listeners.size;
        },
    };
}

test('it hides after 30 seconds, not before', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = fakePage();
    const hide = mock.fn();
    hideGreeting(hide, { target: page });

    context.mock.timers.tick(GREETING_MS - 1);
    assert.equal(hide.mock.callCount(), 0);
    context.mock.timers.tick(1);
    assert.equal(hide.mock.callCount(), 1);
    assert.equal(GREETING_MS, 30_000);
});

test('it hides at once when dismissed, and the timer is cleared', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = fakePage();
    const hide = mock.fn();
    const greeting = hideGreeting(hide, { target: page });

    greeting.dismiss();
    assert.equal(hide.mock.callCount(), 1);
    assert.equal(page.listening, 0);

    context.mock.timers.tick(GREETING_MS * 2);
    greeting.dismiss();
    assert.equal(hide.mock.callCount(), 1, 'hides once only');
});

test('it hides on the first keystroke and then listens no more', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const page = fakePage();
    const hide = mock.fn();
    hideGreeting(hide, { target: page });

    page.fire('beforeinput');
    assert.equal(hide.mock.callCount(), 1);
    assert.equal(page.listening, 0);

    context.mock.timers.tick(GREETING_MS);
    assert.equal(hide.mock.callCount(), 1);
});

test('it does nothing until time moves', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] });
    const hide = mock.fn();
    hideGreeting(hide, { target: fakePage() });

    assert.equal(hide.mock.callCount(), 0);
});
