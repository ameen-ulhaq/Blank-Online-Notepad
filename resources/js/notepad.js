import { copyText, copyWhenReady } from './clipboard.js';
import { download } from './download.js';
import { createEditor } from './editor/index.js';
import { toMarkdown } from './editor/markdown.js';
import { offline } from './offline.js';
import { createAutosave } from './store/autosave.js';
import { BackupError, parseBackup, toBackup } from './store/backup.js';
import { hideGreeting } from './greeting.js';
import { copyNote, createNote, nextTitle } from './store/note-store.js';
import { createRescue, recover } from './store/rescue.js';
import { countWords, docText, formatDate, greeting } from './text.js';

const root = document.documentElement;
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

function remember(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Private modes can refuse storage; the choice then lasts for this visit.
    }
}

function recall(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

const isDark = () => (root.dataset.theme || (prefersDark.matches ? 'dark' : 'light')) === 'dark';

const BLOCKED = 'Your browser is blocking storage, so notes will be lost when you close this tab.';

const warnBeforeLeaving = (event) => event.preventDefault();

/** @param {typeof import('./store/open-store.js').openStore} openStore */
export function notepad(openStore) {
    /** @type {import('./store/note-store.js').NoteStore} */
    let store;
    let autosave;
    let updater;
    let removePreview;
    let toastTimer;
    let askedToPersist = false;
    let edited = false;
    let flashTimer;
    let greetingTimer;
    let greetingHandle;
    let titleEdited = false;
    // Looked up once. Alpine resolves $refs from the element that made the call,
    // and a note's delete button is gone by the time its undo runs.
    let els;
    // Kept out of Alpine's data: its proxies would break ProseMirror.
    let editor;

    return {
        /** @type {import('./store/note-store.js').Note[]} */
        notes: [],
        activeId: null,
        query: '',
        sideOpen: false,
        busy: false,
        persistent: true,
        /** Whether the open note has an edit that could not be written. */
        unwritten: false,
        /** Notes edited here and changed elsewhere at the same time. */
        conflicts: [],
        storageProblem: '',
        updateReady: false,
        /** @type {{ title: string, doc: object, view: string } | null} */
        shared: null,
        dark: isDark(),
        notebook: root.dataset.view === 'nb',
        greeting: greeting(new Date().getHours()),
        /** 'show', then 'out' while it fades, then 'gone'. */
        greetingState: 'show',
        flashed: null,
        /** @type {{ message: string, undo?: () => void } | null} */
        toast: null,
        formatDate,

        async init() {
            const { title, search, toggle, blocks, file, shared, preview } = this.$refs;
            els = { title, search, toggle, file, shared, preview, scroller: this.$root.querySelector('main') };
            editor = createEditor({
                element: blocks,
                menu: document.getElementById('menu'),
                toolbar: document.getElementById('tb'),
                onChange: (doc) => {
                    if (!this.active) return;
                    this.active.doc = doc;
                    this.markDirty();
                },
                onExitTop: () => this.focusTitleEnd(),
                onDrawingDeleted: (restore) => {
                    const id = this.activeId;
                    this.notify('Drawing deleted', () => {
                        if (!this.notes.some((note) => note.id === id)) return;
                        if (id !== this.activeId) this.open(id);
                        restore();
                    });
                },
            });
            // Browsers without plaintext-only would leave the title read-only.
            if (title.contentEditable !== 'plaintext-only') title.contentEditable = 'true';

            prefersDark.addEventListener('change', () => (this.dark = isDark()));

            const opened = await openStore();
            store = opened.store;
            this.persistent = opened.persistent;
            if (!this.persistent) this.storageProblem = BLOCKED;
            const rescue = this.persistent ? createRescue() : undefined;
            if (rescue) await recover(rescue, store);

            autosave = createAutosave(store, {
                rescue,
                onChange: () => this.showSaveState(),
                onSaved: () => {
                    if (this.persistent) this.storageProblem = '';
                },
                onConflict: (id) => this.addConflict(id),
                onError: (error) => this.showStorageError(error),
            });

            const notes = await store.list();
            if (notes.length) {
                notes.forEach((note) => autosave.seen(note));
            } else {
                // A first visit starts with one empty note and nothing else.
                notes.push(createNote({ title: nextTitle(notes) }));
                autosave.save(notes[0]);
            }
            this.notes = notes;

            // Closing or leaving must not lose the last few keystrokes.
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') autosave.park();
            });
            window.addEventListener('pagehide', () => autosave.park());
            updater = offline({
                onUpdate: () => (this.updateReady = true),
                canReload: () => this.saveForReload(),
            });
            store.subscribe((ids) => this.applyChanges(ids));

            if (!this.routeHash()) {
                const last = recall('notepad.last');
                this.open(this.notes.some((note) => note.id === last) ? last : this.newest().id);
            }
            this.focusNote();
            this.startGreeting();
        },

        get active() {
            return this.notes.find((note) => note.id === this.activeId);
        },

        newest() {
            return [...this.notes].sort((a, b) => b.updated - a.updated)[0];
        },

        get visibleNotes() {
            const query = this.query.trim().toLowerCase();

            return [...this.notes]
                .sort((a, b) => b.updated - a.updated)
                .filter((note) => !query || `${note.title} ${docText(note.doc)}`.toLowerCase().includes(query));
        },

        get status() {
            if (this.busy) return 'Saving…';

            const words = countWords(docText(this.active?.doc));
            const state = this.persistent && !this.unwritten ? 'Saved' : 'Not saved';

            return `${state} · ${words} ${words === 1 ? 'word' : 'words'}`;
        },

        /** The message that stays until its cause is gone. */
        get notice() {
            const note = this.notes.find((candidate) => candidate.id === this.conflicts[0]);
            if (note) {
                const which = note.id === this.activeId ? 'This note' : `“${note.title || 'Untitled'}”`;

                return { message: `${which} changed in another tab`, action: 'Reload' };
            }

            if (this.storageProblem) return { message: this.storageProblem, action: 'Export notes' };

            return this.updateReady ? { message: 'Update available', action: 'Update' } : null;
        },

        noticeAction() {
            if (this.conflicts.length) return this.reloadNote(this.conflicts[0]);
            if (this.storageProblem) return this.exportNotes();

            return updater.apply();
        },

        /* notes */

        open(id) {
            autosave.flush();
            this.activeId = id;
            this.show();
            els.scroller.scrollTop = 0;
            this.setHash();
            this.showSaveState();
            remember('notepad.last', id);
        },

        /** Puts the open note on screen. */
        show() {
            titleEdited = false;
            els.title.textContent = this.active.title;
            editor.load(this.active.doc);
        },

        choose(id) {
            this.open(id);
            this.setSide(false);
            this.focusNote();
        },

        /** The title while it is empty, otherwise the end of the note. */
        focusNote() {
            if (this.active.title) editor.focusEnd();
            else els.title.focus({ preventScroll: true });
        },

        focusBody() {
            editor.focusStart();
        },

        focusTitleEnd() {
            els.title.focus();
            getSelection().selectAllChildren(els.title);
            getSelection().collapseToEnd();
        },

        continueBelow() {
            editor.continueBelow();
        },

        newNote() {
            if (!this.active) return;

            const note = createNote({ title: nextTitle(this.notes) });
            this.notes.push(note);
            autosave.save(note);
            this.open(note.id);
            this.setSide(false);
            this.focusBody();
        },

        editTitle() {
            if (!this.active) return;

            const field = els.title;
            // Browsers without plaintext-only can still insert line breaks.
            if (/\n/.test(field.textContent)) field.textContent = field.textContent.replace(/\n+/g, ' ');
            if (!field.textContent) field.innerHTML = '';

            this.active.title = field.textContent;
            titleEdited = true;
            this.markDirty();
        },

        /** A title the person has emptied becomes the next "Note N" again. */
        restoreTitle() {
            const edited = titleEdited;
            titleEdited = false;
            if (!edited || !this.active || this.active.title.trim()) return;

            this.active.title = nextTitle(this.notes);
            els.title.textContent = this.active.title;
            this.markDirty();
        },

        markDirty() {
            edited = true;
            autosave.mark(this.active);

            // Asked on the first edit, not on arrival: some browsers show a prompt.
            if (this.persistent && !askedToPersist) {
                askedToPersist = true;
                navigator.storage?.persist?.().catch(() => {});
            }
        },

        deleteNote(id) {
            autosave.flush();
            const index = this.notes.findIndex((note) => note.id === id);
            const [removed] = this.notes.splice(index, 1);
            this.conflicts = this.conflicts.filter((other) => other !== id);

            // Saved before the delete, so other tabs never see an empty list.
            if (!this.notes.length) {
                const blank = createNote();
                this.notes.push(blank);
                autosave.save(blank);
            }
            const deleted = autosave.remove(id);
            if (id === this.activeId) this.open(this.notes[Math.max(0, index - 1)].id);

            this.notify('Note deleted', async () => {
                const stored = await deleted;
                // Another tab may have written to it just before it was deleted.
                const back = stored && stored.updated > removed.updated ? stored : removed;
                if (this.notes.some((note) => note.id === id)) return;

                this.notes.splice(Math.min(index, this.notes.length), 0, back);
                autosave.save(back);
                this.open(id);
            });
        },

        /* saving */

        showSaveState() {
            this.busy = autosave.busy;
            this.unwritten = autosave.hasFailed(this.activeId);

            // Ask before closing a tab that holds the only copy of something.
            window[this.atRisk() ? 'addEventListener' : 'removeEventListener']('beforeunload', warnBeforeLeaving);
        },

        /** Whether leaving the page now would lose something. */
        atRisk() {
            return autosave.stuck || (!this.persistent && edited);
        },

        /** Writes what has been typed, and says whether a reload is now safe. */
        async saveForReload() {
            // Typing can carry on while a write is under way.
            while (autosave.busy) {
                autosave.flush();
                await autosave.settled();
            }
            if (!this.atRisk()) return true;

            this.notify('Not updated: some changes are not saved. Export your notes first.', null, 6000);

            return false;
        },

        showStorageError(error) {
            const full = [error?.name, error?.inner?.name].includes('QuotaExceededError');

            this.storageProblem = full
                ? 'Storage is full, so your latest changes are not saved. Export your notes, then free up space.'
                : 'Your latest changes could not be saved. Export your notes to keep a copy.';
        },

        /* other tabs */

        async applyChanges(ids) {
            for (const id of ids) {
                const stored = await store.get(id);
                // Looked at after the read: an edit may have started meanwhile.
                const local = this.notes.find((note) => note.id === id);

                if (!stored) {
                    // An edit in progress here outlives a delete made elsewhere.
                    if (local && !autosave.isUnsaved(id)) await this.dropNote(id);
                } else if (!local) {
                    autosave.seen(stored);
                    this.notes.push(stored);
                } else if (stored.updated > (autosave.version(id) ?? local.updated)) {
                    if (autosave.isUnsaved(id)) this.addConflict(id);
                    else this.replaceNote(stored);
                }
            }
        },

        replaceNote(stored) {
            autosave.seen(stored);
            Object.assign(this.notes.find((note) => note.id === stored.id), stored);
            if (stored.id === this.activeId) this.show();
        },

        async dropNote(id) {
            autosave.discard(id);
            this.notes = this.notes.filter((note) => note.id !== id);
            this.conflicts = this.conflicts.filter((other) => other !== id);

            if (!this.notes.length) {
                const stored = await store.list();
                stored.forEach((note) => autosave.seen(note));
                this.notes = stored.length ? stored : [createNote()];
                if (!stored.length) autosave.save(this.notes[0]);
            }
            if (id === this.activeId) {
                this.open(this.newest().id);
                this.notify('This note was deleted in another tab');
            }
        },

        addConflict(id) {
            // A refused write can report after its note has been deleted.
            const known = this.notes.some((note) => note.id === id);
            if (known && !this.conflicts.includes(id)) this.conflicts.push(id);
        },

        /** Takes the newer copy. What was typed here is kept as a separate note. */
        async reloadNote(id) {
            // Let a pending write be refused first, so it cannot report again afterwards.
            autosave.flush();
            await autosave.settled();
            const stored = await store.get(id);
            const local = this.notes.find((note) => note.id === id);
            this.conflicts = this.conflicts.filter((other) => other !== id);
            if (!local || !stored) return;

            const content = (note) => JSON.stringify([note.title, note.doc]);
            if (content(local) !== content(stored)) {
                const kept = createNote({ title: `${local.title || 'Untitled'} (copy)`, doc: copyNote(local.doc) });
                this.notes.push(kept);
                autosave.save(kept);
                this.notify('Your version was kept as a copy');
            }
            autosave.discard(id);
            this.replaceNote(stored);
        },

        /* export and import */

        async exportNotes() {
            autosave.flush();
            await autosave.settled();

            const notes = new Map();
            try {
                (await store.exportAll()).forEach((note) => notes.set(note.id, note));
            } catch {
                this.notes.forEach((note) => notes.set(note.id, copyNote(note)));
            }
            // Edits that storage rejected belong in the file; stale ones do not.
            autosave
                .unwritten()
                .filter((note) => !this.conflicts.includes(note.id))
                .forEach((note) => notes.set(note.id, note));

            this.saveFile('blank-notes', [...notes.values()]);
        },

        /** One note, in the same format, so "Import notes" reads it. */
        exportNote(note) {
            this.saveFile('blank-note', [note]);
        },

        saveFile(name, notes) {
            const now = new Date();
            const day = new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
            download(`${name}-${day}.json`, toBackup(notes, now));
        },

        chooseImport() {
            els.file.click();
        },

        async importNotes() {
            const [file] = els.file.files;
            els.file.value = ''; // So the same file can be chosen again.
            if (!file || !this.active) return;

            try {
                const incoming = parseBackup(await file.text(), editor.accepts);
                autosave.flush();
                await autosave.settled();

                const { added, updated, unchanged, ids } = await store.importAll(incoming);
                await this.applyChanges(ids);
                this.notify(`Imported: ${added} new, ${updated} updated, ${unchanged} unchanged`, null, 5000);
            } catch (error) {
                if (error instanceof BackupError) this.notify(error.message, null, 6000);
                else this.showStorageError(error);
            }
        },

        /* links */

        setHash() {
            history.replaceState(null, '', `#n-${this.active.token}`);
        },

        /**
         * Follows the address bar: to a note in this browser, or to one carried
         * in the link. The hash never leaves the browser; keep it that way.
         */
        routeHash() {
            const match = /^#n-(.+)$/.exec(location.hash);
            if (!match) return false;

            const note = this.notes.find((candidate) => candidate.token === match[1]);
            if (note) {
                if (note.id !== this.activeId) this.open(note.id);

                return true;
            }
            // Local tokens are 8 characters; a note in a link is far longer.
            if (match[1].length > 16) this.openShared(match[1]);
            else this.notify("That note isn't in this browser.");

            return false;
        },

        /* shared notes */

        async openShared(token) {
            // The note's text does not stay in the address bar or its history entry.
            if (this.activeId) this.setHash();

            try {
                const { readShareToken, createPreview } = await import('./share/index.js');
                const shared = await readShareToken(token, editor.accepts);

                this.closeShared();
                this.shared = shared;
                removePreview = createPreview(els.preview, shared.doc);
                els.shared.showModal();
            } catch (error) {
                const message = error?.name === 'ShareError' ? error.message : 'That shared link could not be opened.';
                this.notify(message, null, 6000);
            }
        },

        closeShared() {
            removePreview?.();
            removePreview = null;
            this.shared = null;
            if (els.shared.open) els.shared.close();
        },

        /** Always a new note: a link never changes one that is already here. */
        addShared() {
            if (!this.shared) return;

            const { title, doc } = this.shared;
            const note = createNote({ title: `${title || 'Untitled'} (shared)`, doc: copyNote(doc) });
            this.closeShared();
            this.notes.push(note);
            autosave.save(note);
            this.open(note.id);
            this.focusNote();
        },

        /* sidebar */

        setSide(open) {
            this.sideOpen = open;
            // The panel is still hidden on this tick, and hidden inputs cannot take focus.
            if (open) setTimeout(() => els.search.focus(), 40);
        },

        closeSideFromOutside(event) {
            if (this.sideOpen && !event.target.closest('#side, #tog')) this.setSide(false);
        },

        escapeSide() {
            if (!this.sideOpen) return;

            this.setSide(false);
            els.toggle.focus();
        },

        /* toast, copy and share */

        notify(message, undo, duration = undo ? 6000 : 2400, { label, detail } = {}) {
            this.toast = { message, undo, label, detail };
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => (this.toast = null), duration);
        },

        undoToast() {
            this.toast?.undo?.();
            this.toast = null;
        },

        flash(button) {
            this.flashed = button;
            clearTimeout(flashTimer);
            flashTimer = setTimeout(() => (this.flashed = null), 1400);
        },

        async share() {
            if (!this.active) return;

            const note = copyNote(this.active);
            const link = import('./share/index.js').then(async (module) => ({
                ...(await module.createShareLink(note, this.notebook ? 'nb' : 'plain', location.origin + location.pathname, editor.accepts)),
                kilobytes: module.kilobytes,
            }));
            // Started now, while the click still permits it.
            const copying = copyWhenReady(link.then((result) => (result.ok ? result.url : Promise.reject(new Error()))));

            let result;
            try {
                result = await link;
            } catch {
                return this.notify('The link could not be made. Reload the page and try again.', null, 5000);
            }
            const { ok, size, long, drawings, kilobytes } = result;

            if (!ok) {
                const measured = size ? ` (${kilobytes(size)})` : '';

                return this.notify(`This note is too large for a link${measured}.`, () => this.exportNote(note), 10_000, {
                    label: 'Export file',
                });
            }
            if (!(await copying)) return this.notify('Copy was blocked by the browser');

            this.flash('share');
            const parts = [`Link size ${kilobytes(size)}.`];
            if (drawings) parts.push(`Includes ${drawings === 1 ? 'the drawing' : `all ${drawings} drawings`}, stroke by stroke.`);
            if (long) parts.push('Some chat apps may cut a link this long.');
            this.notify('Link copied. Anyone with it can read this note.', null, long ? 9000 : 5000, { detail: parts.join(' ') });
        },

        async copyMarkdown() {
            const copied = await copyText(toMarkdown(this.active));

            this.flash('copy');
            this.notify(copied ? 'Copied as Markdown' : 'Copy was blocked by the browser');
        },

        /* preferences */

        toggleTheme() {
            const theme = isDark() ? 'light' : 'dark';
            root.dataset.theme = theme;
            remember('notepad.theme', theme);
            this.dark = theme === 'dark';
        },

        /** Shows the greeting for a while, then fades it out. */
        startGreeting() {
            greetingHandle = hideGreeting(() => this.fadeGreeting());
        },

        dismissGreeting() {
            greetingHandle?.dismiss();
        },

        fadeGreeting() {
            if (this.greetingState !== 'show') return;

            const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            this.greetingState = still ? 'gone' : 'out';
            if (!still) greetingTimer = setTimeout(() => (this.greetingState = 'gone'), 300);
        },

        toggleView() {
            this.notebook = !this.notebook;
            if (this.notebook) root.dataset.view = 'nb';
            else delete root.dataset.view;
            remember('notepad.view', this.notebook ? 'nb' : 'plain');
            this.focusNote();
        },
    };
}
