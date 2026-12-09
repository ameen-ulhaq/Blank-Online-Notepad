// The greeting card goes away by itself: after a delay, or at once when the
// person dismisses it or starts typing.

export const GREETING_MS = 30_000;

/**
 * Calls `onHide` once, at the first of: the delay passing, `dismiss()`, or an
 * edit anywhere on the page. Afterwards the timer and the listener are gone.
 *
 * @param {() => void} onHide
 * @param {{ delay?: number, target?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> }} [options]
 * @returns {{ dismiss: () => void }}
 */
export function hideGreeting(onHide, { delay = GREETING_MS, target = document } = {}) {
    let done = false;
    let timer;

    // `beforeinput` fires for typing and pasting, not for Tab, arrows or modifiers.
    const events = ['beforeinput'];
    const dismiss = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        events.forEach((type) => target.removeEventListener(type, dismiss, true));
        onHide();
    };

    events.forEach((type) => target.addEventListener(type, dismiss, true));
    timer = setTimeout(dismiss, delay);

    return { dismiss };
}
