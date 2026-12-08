import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { serviceWorker } from './scripts/service-worker.js';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.js'],
            refresh: true,
        }),
        serviceWorker(),
    ],
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
