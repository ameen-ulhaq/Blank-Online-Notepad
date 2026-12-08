// Registers the service worker and says when a newer version is ready.

const HOUR = 60 * 60 * 1000;

/**
 * @param {object} options
 * @param {() => void} options.onUpdate A newer version is waiting.
 * @param {() => Promise<boolean>} options.canReload Asked just before reloading.
 * @returns {{ apply: () => void }} `apply` switches to the new version.
 */
export function offline({ onUpdate, canReload }) {
    const worker = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    let registration;

    const reload = async () => {
        if (await canReload()) location.reload();
    };

    async function register() {
        registration = await worker.register('/sw.js', { updateViaCache: 'none' });

        // The first install is not an update: there was no version before it.
        const announce = () => worker.controller && onUpdate();
        const watch = (installing) =>
            installing?.addEventListener('statechange', () => installing.state === 'installed' && announce());

        if (registration.waiting) announce();
        watch(registration.installing);
        registration.addEventListener('updatefound', () => watch(registration.installing));

        // A tab left open for days still hears about new versions.
        let checked = Date.now();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible' || Date.now() - checked < HOUR) return;
            checked = Date.now();
            registration.update().catch(() => {}); // Offline.
        });
    }

    if (worker && import.meta.env.PROD) {
        // Another tab may switch versions under this one, which then runs old scripts.
        let controlled = Boolean(worker.controller);
        worker.addEventListener('controllerchange', () => {
            if (controlled) onUpdate();
            controlled = true;
        });

        // After the page has loaded, so caching does not compete with it.
        const start = () => register().catch(() => {}); // Private modes can refuse.
        if (document.readyState === 'complete') start();
        else window.addEventListener('load', start, { once: true });
    } else if (worker) {
        // A worker left by a production build would serve stale pages in development.
        worker.getRegistrations().then((all) => all.forEach((each) => each.unregister()));
    }

    return {
        apply() {
            const waiting = registration?.waiting;
            if (!waiting) return reload(); // Another tab already switched.

            worker.addEventListener('controllerchange', reload, { once: true });
            waiting.postMessage('skip-waiting');
        },
    };
}
