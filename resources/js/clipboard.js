/** @returns {Promise<boolean>} Whether the text reached the clipboard. */
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Fall through to the older approach, which works on insecure origins.
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();

    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch {
        copied = false;
    }
    area.remove();

    return copied;
}

/**
 * Copies text that is still being prepared. Some browsers allow a copy only while
 * handling the click, so this must be called there, before anything is awaited.
 *
 * @param {Promise<string>} text Rejects when there turns out to be nothing to copy.
 */
export async function copyWhenReady(text) {
    if (globalThis.ClipboardItem && navigator.clipboard?.write) {
        try {
            const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
            blob.catch(() => {});
            await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);

            return true;
        } catch {
            // Fall through.
        }
    }

    return text.then(copyText, () => false);
}
