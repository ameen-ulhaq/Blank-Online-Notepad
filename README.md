# Blank: Online Notepad That Works Offline

A minimal notepad that runs in the browser. Laravel only serves the page; notes are never stored on a server, and there is no database.

**Status:** the interface, the editor and drawing work. Saving and offline support are not built yet: notes are held in memory and are lost on reload.

## Writing

- Type `/` for blocks: headings, bulleted, numbered and to-do lists, quote, code, divider.
- `/draw` adds a sketch area for mouse, touch or stylus: pen, whole-stroke eraser, five colours, three thicknesses.
- Markdown shortcuts: `#`, `##`, `###`, `-`, `1.`, `[]`, `>`, three backticks, `---`.
- Select text for bold, italic, strikethrough and inline code. Ctrl/Cmd+B and I work too.
- Drag the `⋮⋮` handle to reorder blocks, or press Alt+↑ / Alt+↓.
- Pasted Markdown becomes blocks, and the copy button exports the note as Markdown.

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

Not implemented yet. It will use a web manifest and a service worker. The drawing and drag-grip scripts load on demand, so the service worker will need to cache them up front.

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
