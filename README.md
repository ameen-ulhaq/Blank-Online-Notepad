# Blank: Online Notepad That Works Offline

A minimal notepad that runs in the browser. Laravel only serves the page; notes are never stored on a server, and there is no database.

**Status:** the interface is in place (themes, plain and notebook views, notes sidebar). The editor, saving and offline support are not built yet: notes are held in memory and are lost on reload.

## Run

Needs PHP 8.3+, Composer and Node.

```bash
composer install
cp .env.example .env
php artisan key:generate
npm install
npm run build
php artisan serve
```

For development, run `npm run dev` next to `php artisan serve`.

## Test

```bash
php artisan test
npm test
./vendor/bin/pint
```

## Offline

Not implemented yet. It will use a web manifest and a service worker.

## Deploy

1. `composer install --no-dev --optimize-autoloader`
2. `npm ci && npm run build`
3. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` and `APP_URL`. The canonical tag, social image URL and sitemap are built from `APP_URL`.
4. Point the web root at `public/` and make `storage/` and `bootstrap/cache/` writable.
5. `php artisan optimize`

`/robots.txt` is served by Laravel, so the web server must pass it to `index.php`. Laravel's sample Nginx config has a `location = /robots.txt` block that stops this: remove it.

## Search indexing

`SEO_INDEXABLE` is `false` by default: every page is marked `noindex, nofollow` and `/robots.txt` disallows everything. Set `SEO_INDEXABLE=true` on the public production site to allow indexing and list the sitemap in `/robots.txt`. Re-run `php artisan optimize` after changing it.

SEO defaults live in `config/seo.php`.
