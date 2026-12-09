# Blank: Online Notepad That Works Offline

A minimal notepad that runs in the browser. Laravel renders the page (live, or once as a static export for GitHub Pages); notes are never stored on a server, and there is no database.

**Status:** the interface, the editor, drawing, saving, offline use and sharing by link work. The app can be installed.

## Writing

- Type `/` for blocks: headings, bulleted, numbered and to-do lists, quote, code, divider.
- `/draw` adds a sketch area for mouse, touch or stylus: pen, whole-stroke eraser, five colours, three thicknesses.
- Markdown shortcuts: `#`, `##`, `###`, `-`, `1.`, `[]`, `>`, three backticks, `---`.
- Select text for bold, italic, strikethrough and inline code. Ctrl/Cmd+B and I work too.
- Drag the `⋮⋮` handle to reorder blocks, or press Alt+↑ / Alt+↓.
- Pasted Markdown becomes blocks, and the copy button exports the note as Markdown.

## Saving

- A first visit opens one empty note titled "Note 1", with the cursor in its body, and nothing else: no sample note or tour. New notes are "Note 2", "Note 3" and so on: one more than the highest "Note N" in use, so a number is never reused after a deletion. The title is a real value; if you empty it, it becomes the next "Note N" when you leave the field. Existing notes, including ones called "Untitled", are never renamed. Clearing the site's data brings back the first-visit state.
- A small greeting card floats at the bottom of the screen on every load. It takes no space, and fades after 30 seconds, when you press its × or when you start typing (`resources/js/greeting.js`). With reduced motion it disappears without a fade. The HTML has a plain "Welcome to your notepad." line; the time-of-day greeting replaces it when the script loads.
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

Browser checks of the first visit, the greeting card and the note titles (need Python Playwright and a built, served `dist/`):

```bash
python3 tests/e2e/first-visit.py http://localhost:8766/
python3 tests/e2e/greeting-and-titles.py http://localhost:8766/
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

## Deploying

The live site is a static export on GitHub Pages at https://blank-online-notepad.ameenulhaq.com. No PHP runs in production: Laravel only renders the files once, at build time.

### GitHub Pages

One-time setup, by hand:

1. Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Same page, **Custom domain**: `blank-online-notepad.ameenulhaq.com`.
3. At the DNS provider, add a `CNAME` record for `blank-online-notepad` pointing to `<github-user>.github.io`.
4. When GitHub has issued the certificate, tick **Enforce HTTPS**. Service workers only run over HTTPS.
5. Optional: **Settings → Secrets and variables → Actions → Variables**, add `SEO_INDEXABLE`. Leave it unset (or anything but `true`) until launch.

After that, every push to `main` runs `.github/workflows/pages.yml` (or run it from the **Actions** tab):

1. Install PHP 8.3 and Node, `composer install`, `npm ci`, `npm run build`.
2. Run the JS and PHP tests. A failure stops the deploy.
3. `composer install --no-dev --optimize-autoloader`, then `php artisan blank:export` with `APP_URL=https://blank-online-notepad.ameenulhaq.com` and `SEO_INDEXABLE` from the variable.
4. Upload `dist/` and deploy it.
5. `scripts/smoke.sh` checks the live site: status, content type and compression of `/`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/sw.js`, a missing page (must be the friendly 404), and the redirect from http to https. It retries once after a minute because the CDN can lag. It runs after the deploy, so a failure is a warning about the live site, not a rollback.

To build the same files locally:

```bash
npm ci && npm run build
APP_URL=https://blank-online-notepad.ameenulhaq.com php artisan blank:export   # writes dist/
scripts/smoke.sh https://blank-online-notepad.ameenulhaq.com                    # after deploying
```

`blank:export` refuses to run if `APP_URL` is not an `https` address on a real host, so no file can name `localhost`. It writes `index.html`, `404.html`, `robots.txt`, the contents of `public/` (assets, icons, manifest, `sw.js`, `og-image.png`, `brand/`), `CNAME` and an empty `.nojekyll`. It writes `sitemap.xml` only when `SEO_INDEXABLE=true`.

### What Pages cannot do

- **Custom headers.** No `X-Robots-Tag`, no `Content-Security-Policy`, no `Cache-Control` of our own. Indexing is therefore controlled in the files: while `SEO_INDEXABLE=false` the export has `<meta name="robots" content="noindex, nofollow">`, a `robots.txt` with `Disallow: /` and no sitemap; when true it has none of that. On a PHP host the `RobotsHeader` middleware also sends the header.
- **Long asset cache.** Pages sets a short cache lifetime (about ten minutes) on every file, including the hashed ones, and its CDN can serve a page up to that long after a deploy. The service worker copes: if the cached page names other files than this build's, the install fails and is retried on a later visit rather than caching a mismatched page.
- **Redirects and rewrites.** Unknown paths get `404.html`.

A free Cloudflare proxy in front of the domain could add headers, a CSP and longer caching later. Not set up.

### A PHP host instead

1. `composer install --no-dev --optimize-autoloader` and `npm ci && npm run build` (also writes `public/sw.js`).
2. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` and `APP_URL`. The canonical tag, social image URL and sitemap are built from `APP_URL`.
3. Point the web root at `public/`, make `storage/` and `bootstrap/cache/` writable, then `php artisan optimize` and reload PHP-FPM.
4. Serve over HTTPS. Publish a release in one step if you can (for example by switching a symlink), so the new `sw.js` never meets the old page.

The worker must not be cached by the web server or a CDN. `public/.htaccess` handles Apache; for Nginx:

```nginx
location = /sw.js { add_header Cache-Control "no-cache"; }
```

Nginx also needs `application/manifest+json webmanifest;` in its MIME types if it lacks it. Assets must be served from the app's own domain: a CDN `ASSET_URL` is not supported offline.

`/robots.txt` is served by Laravel, so the web server must pass it to `index.php`. Laravel's sample Nginx config has a `location = /robots.txt` block that stops this: remove it.

The site sets no cookies: the session and CSRF middleware are removed in `bootstrap/app.php`.

## Search indexing

`SEO_INDEXABLE` is `false` by default: every page is marked `noindex, nofollow` and `/robots.txt` disallows everything. Set `SEO_INDEXABLE=true` on the public production site to allow indexing and list the sitemap in `/robots.txt`. On GitHub Pages that means setting the `SEO_INDEXABLE` repository variable to `true` and re-running the workflow. On a PHP host, re-run `php artisan optimize` after changing it.

SEO defaults and the FAQ live in `config/seo.php`; the content under the editor is `resources/views/partials/about.blade.php`. On a PHP host every response also carries an `X-Robots-Tag` header matching the robots meta tag; GitHub Pages cannot send it, so the meta tag and `robots.txt` do the work there.

## Launch checklist

- [ ] Set `APP_URL` to the public HTTPS address.
- [ ] Set the `SEO_INDEXABLE` repository variable to `true` and re-run the Pages workflow (on a PHP host: set it in `.env`, then `php artisan optimize`).
- [ ] Check `/robots.txt` allows crawling and lists the sitemap.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.
- [ ] Paste the address into a link-preview tester and check `og-image.png`, title and description.
