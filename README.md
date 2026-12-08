# Blank: Online Notepad That Works Offline

A minimal notepad that runs in the browser. Laravel only serves the page; notes are never stored on a server, and there is no database.

**Status:** the interface, the editor, drawing, saving, offline use and sharing by link work. The app can be installed.

## Writing

- Type `/` for blocks: headings, bulleted, numbered and to-do lists, quote, code, divider.
- `/draw` adds a sketch area for mouse, touch or stylus: pen, whole-stroke eraser, five colours, three thicknesses.
- Markdown shortcuts: `#`, `##`, `###`, `-`, `1.`, `[]`, `>`, three backticks, `---`.
- Select text for bold, italic, strikethrough and inline code. Ctrl/Cmd+B and I work too.
- Drag the `⋮⋮` handle to reorder blocks, or press Alt+↑ / Alt+↓.
- Pasted Markdown becomes blocks, and the copy button exports the note as Markdown.

## Saving

- Notes are saved in this browser (IndexedDB) shortly after you stop typing. Clearing the site's data deletes them, so export a backup if they matter.
- The notes panel searches titles and text, deletes with undo, and exports or imports all notes. The address bar holds a `#n-<token>` link to the open note, which works in this browser only. To send a note to someone, use Copy link.
- With two tabs open, each follows the other's changes. A tab never writes over a newer copy: if you edited both at once it offers to reload, and keeps your version as a second note.
- If the browser blocks storage or it is full, the app says so and offers an export.

The export file is `{ "app": "blank", "version": 1, "exportedAt": "…", "notes": [...] }`. Import merges by note id and keeps the newest copy.

Storage sits behind the `NoteStore` interface in `resources/js/store/note-store.js`. The IndexedDB schema is versioned: add a `version()` block for a change, never edit a released one. An unsaved edit in a closing tab is held in `localStorage` for a moment and written on the next visit.

## Sharing

**Copy link** puts the whole note inside the link: title, text, every drawing stroke, and the view. Nothing is uploaded.

- **Anyone with the link can read the note.** There is no revoke and no expiry. Editing or deleting your note does not change a link already sent, and wherever you paste it keeps a copy.
- The note sits after `#`, which browsers do not send to servers. Keep it that way: no analytics or logging may read `location.hash`.
- Opening a link shows a read-only preview. **Add to my notes** saves it as a new note titled `<title> (shared)`; it never changes an existing one. This works offline in a browser that has opened the app before.
- A link over 8 KB gets a warning that some chat apps may cut it. Over 32 KB, mostly drawings, no link is made and the note can be exported as a file instead.

The link is `#n-` followed by `{ "v": 1, "title", "blocks", "view" }` as JSON, deflated (zlib) and written in base64url. A browser without `CompressionStream` writes it uncompressed, so its links are longer; one without `DecompressionStream` cannot open compressed links.

A link is untrusted input (`resources/js/share/payload.js`): the document is rebuilt from an allow-list of node types, marks and values, checked against the editor's schema, and never treated as HTML. The editor has no link mark, so a payload with one is refused. Stroke values must be finite and within limits, colours and widths are held to the toolbar's, and anything damaged or oversized is refused whole.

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

After one visit the app opens and works with no network, and the browser can install it (web manifest: `public/manifest.webmanifest`).

### How the service worker is built

`npm run build` writes `public/sw.js` (not committed). A small Vite plugin, `scripts/service-worker.js`, runs once the build is on disk and fills in `resources/sw/worker.js`:

- **Precache list:** the app page (`/`), every file named in Vite's `public/build/manifest.json` (including the drawing and drag-grip chunks that load on demand), and the manifest and icons.
- **Version:** a hash of the worker, that list, the Blade views, `config/seo.php` and the icons. Any change to them makes a new worker, so a change to a view needs a build too.

### How it behaves

- The app page and its files come from the cache, online or not. Other pages go to the network and fall back to the app when offline.
- `/sw.js`, `/robots.txt`, `/sitemap.xml` and `/up` always go to the network.
- A new version downloads in the background, then the app shows **Update available**. Nothing reloads until you press **Update**, and then only once your typing is saved.
- The two previous caches are kept, so a tab still on an old version can load its files.
- The worker is registered in production builds only. With `npm run dev` any registered worker is removed.

The app icons (`public/icon-*.png`, `apple-touch-icon.png`, `favicon.*`) and the social image are static files; logos are in `public/brand/`.

### Manual test checklist

Run `npm run build` and `php artisan serve`, then in Chrome:

1. Open the app. DevTools → Application → Service workers shows `sw.js` activated, and Manifest shows no errors.
2. Stop the server (or tick Offline). Reload: the app opens.
3. Still offline: write a note, add `/draw`, sketch, reload. Both are there.
4. Type, close the tab at once, and reopen it. The last words are there.
5. Start the server, change a view, run `npm run build`, and reload the app. **Update available** appears; the page changes only after **Update**.
6. Install it from the address bar, and on an iPhone use Share → Add to Home Screen. It opens in its own window with the icon.

On iOS the installed app keeps its own storage: notes written in Safari are not in it. Export from one and import into the other.

## Deploy

1. `composer install --no-dev --optimize-autoloader`
2. `npm ci && npm run build` (also writes `public/sw.js`)
3. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` and `APP_URL`. The canonical tag, social image URL and sitemap are built from `APP_URL`.
4. Point the web root at `public/` and make `storage/` and `bootstrap/cache/` writable.
5. `php artisan optimize`, and reload PHP-FPM so no old template stays in its cache.
6. Serve over HTTPS: browsers run service workers only there (or on `localhost`).

Publish a release in one step if you can (for example by switching a symlink), so the new `sw.js` never meets the old page.

The worker must not be cached by the web server or a CDN. `public/.htaccess` handles Apache; for Nginx:

```nginx
location = /sw.js { add_header Cache-Control "no-cache"; }
```

Nginx also needs `application/manifest+json webmanifest;` in its MIME types if it lacks it. Assets must be served from the app's own domain: a CDN `ASSET_URL` is not supported offline.

`/robots.txt` is served by Laravel, so the web server must pass it to `index.php`. Laravel's sample Nginx config has a `location = /robots.txt` block that stops this: remove it.

## Search indexing

`SEO_INDEXABLE` is `false` by default: every page is marked `noindex, nofollow` and `/robots.txt` disallows everything. Set `SEO_INDEXABLE=true` on the public production site to allow indexing and list the sitemap in `/robots.txt`. Re-run `php artisan optimize` after changing it.

SEO defaults and the FAQ live in `config/seo.php`; the content under the editor is `resources/views/partials/about.blade.php`. Every response carries an `X-Robots-Tag` header matching the robots meta tag.

## Launch checklist

- [ ] Set `APP_URL` to the public HTTPS address.
- [ ] Set `SEO_INDEXABLE=true`, then run `php artisan optimize`.
- [ ] Check `/robots.txt` allows crawling and lists the sitemap.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.
- [ ] Paste the address into a link-preview tester and check `og-image.png`, title and description.
