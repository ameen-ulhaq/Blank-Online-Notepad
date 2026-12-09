# Blank: Online Notepad That Works Offline

A clean, minimal, offline-first notepad that runs entirely in the browser. Laravel only serves the page; **notes never touch a server or database**.

## Reference spec
`docs/prototype.html` (single-file, working prototype) is the source of truth for look and behaviour: colour tokens and themes, icons, floating right sidebar, topbar icons, plain vs notebook (ruled paper) view, slash menu, markdown shortcuts, floating selection toolbar, drag handle, drawing block, share/copy behaviour. Port it faithfully, with two intended differences: the welcome card floats and hides itself (after 30 s, on dismiss or on typing) and a first visit opens one empty note titled "Note 1", not a seeded note. Where the prototype hand-rolls something (its contenteditable editor), replace it with the libraries below but keep the same UX and the same CSS tokens.

## Stack (do not add React, Vue or Livewire)
- Laravel (latest installed version), Blade, Vite, Alpine.js
- Editor: Tiptap (headless, vanilla JS). If an extension is paid/Pro, build the feature yourself and tell me.
- **Licences (all packages):** MIT, Apache-2.0, BSD and ISC are acceptable. Anything GPL/AGPL/LGPL, source-available or commercial needs my approval first. Check the licence before installing.
- Storage: IndexedDB through Dexie, behind a `NoteStore` interface
- Plain JS (ES modules) with JSDoc types. Pint for PHP. No TypeScript unless I ask.

## Hard rules
1. **No database for notes.** No auth, no accounts, no analytics or trackers. `.env` must use `SESSION_DRIVER=file`, `CACHE_STORE=file`, `QUEUE_CONNECTION=sync`; the app must run with no database configured.
2. All note data lives in the browser (IndexedDB). Keep storage behind `NoteStore` (`list/get/save/delete/exportAll/importAll`) so a server-backed implementation can be added later without touching the UI.
3. Must work fully offline after first load (web manifest + service worker).
4. Never claim features in copy that are not implemented (no "sync", no "cloud").
5. Performance budget: Lighthouse mobile ≥ 95 on Performance, Accessibility, Best Practices, SEO. Keep the JS small, lazy-load the drawing code, system font stack, no layout shift.
6. Accessibility: keyboard reachable controls, `aria-label` on icon buttons, visible focus, `prefers-reduced-motion` respected, sufficient contrast in both themes.

## Data model
Note: `{ id, token, title, updated, doc }` where `doc` is Tiptap JSON. `token` is a random 8-char id used for deep links (`#n-<token>`).
Drawing node attrs: `strokes: [{ c: 'ink'|'red'|'blue'|'green'|'amber', w: number, p: [[xNormalised0to1, yPixels], ...] }]`. Keep this format (the prototype uses it). Drawing area height is `calc(var(--lh) * 10)` so it stays on the notebook grid.

## SEO (this is a goal, not an afterthought)
- Title: `Blank: Online Notepad That Works Offline`
- Meta description (about 150 chars, no stuffing): `Free, clean online notepad with blocks, drawing and dark mode. Saves in your browser and works offline. No sign-up.`
- Target phrases (use naturally in visible copy, never stuff): online notepad, offline notepad, notepad that works offline, free online notepad, online notepad with drawing.
- No `<meta name="keywords">` tag: Google ignores it.
- Required: canonical (built from `config('app.url')`), `lang`, robots meta, Open Graph + Twitter card with a 1200×630 image, `theme-color`, JSON-LD `WebApplication` (free, browser, offline capable), `robots.txt`, `/sitemap.xml`.
- The app screen is mostly empty HTML, so add a **crawlable content section** under the editor (features, how offline works, privacy, short FAQ). Exactly one `<h1>`, located there. The note title in the editor is not an `h1`. Only add `FAQPage` JSON-LD if the FAQ is visible on the page.
- All SEO values live in `config/seo.php` and are overridable per view through the `partials/seo.blade.php` partial.

## Workflow
- One branch and one PR per milestone (`feat/<name>`). Small commits, clear messages.
- Before every commit: `./vendor/bin/pint`, `npm run build`, `php artisan test` (and JS tests when they exist).
- Ask before adding any dependency not listed here. List new dependencies and their licences in the PR description.
- Keep a short `README.md` current (what it is, how to run, how to build, how offline works, how to deploy).
- AGENTS.md's Laravel Boost step is intentionally skipped.
