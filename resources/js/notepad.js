import { copyText } from './clipboard.js';
import { createEditor } from './editor/index.js';
import { toMarkdown } from './editor/markdown.js';
import { createNote } from './store/note-store.js';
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

const isDark = () => (root.dataset.theme || (prefersDark.matches ? 'dark' : 'light')) === 'dark';

/** @param {import('./store/note-store.js').NoteStore} store */
export function notepad(store) {
    let saveTimer;
    let toastTimer;
    let flashTimer;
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
        dark: isDark(),
        notebook: root.dataset.view === 'nb',
        greeting: greeting(new Date().getHours()),
        flashed: null,
        /** @type {{ message: string, undo?: () => void } | null} */
        toast: null,
        formatDate,

        async init() {
            const { title, search, toggle, blocks } = this.$refs;
            els = { title, search, toggle, scroller: this.$root.querySelector('main') };
            editor = createEditor({
                element: blocks,
                menu: document.getElementById('menu'),
                toolbar: document.getElementById('tb'),
                onChange: (doc) => {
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

            this.notes = await store.list();
            if (!this.notes.length) this.notes.push(createNote());

            if (!this.routeHash()) {
                this.open([...this.notes].sort((a, b) => b.updated - a.updated)[0].id);
            }
            this.focusNote();
        },

        get active() {
            return this.notes.find((note) => note.id === this.activeId);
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

            return `Saved for this session · ${words} ${words === 1 ? 'word' : 'words'}`;
        },

        /* notes */

        open(id) {
            this.flush();
            this.activeId = id;
            els.title.textContent = this.active.title;
            editor.load(this.active.doc);
            els.scroller.scrollTop = 0;
            this.setHash();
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
            const note = createNote();
            this.notes.push(note);
            store.save(note);
            this.open(note.id);
            this.setSide(false);
            els.title.focus();
        },

        editTitle() {
            const field = els.title;
            // Browsers without plaintext-only can still insert line breaks.
            if (/\n/.test(field.textContent)) field.textContent = field.textContent.replace(/\n+/g, ' ');
            if (!field.textContent) field.innerHTML = '';

            this.active.title = field.textContent;
            this.markDirty();
        },

        markDirty() {
            this.active.updated = Date.now();
            this.busy = true;
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => this.flush(), 350);
        },

        /** Writes a pending edit now, before the active note changes. */
        flush() {
            if (!this.busy) return;

            clearTimeout(saveTimer);
            store.save(this.active);
            this.busy = false;
        },

        deleteNote(id) {
            this.flush();
            const index = this.notes.findIndex((note) => note.id === id);
            const [removed] = this.notes.splice(index, 1);
            store.delete(id);

            if (!this.notes.length) {
                const blank = createNote();
                this.notes.push(blank);
                store.save(blank);
            }
            if (id === this.activeId) this.open(this.notes[Math.max(0, index - 1)].id);

            this.notify('Note deleted', () => {
                this.notes.splice(Math.min(index, this.notes.length), 0, removed);
                store.save(removed);
                this.open(removed.id);
            });
        },

        /* links */

        setHash() {
            history.replaceState(null, '', `#n-${this.active.token}`);
        },

        /** Opens the note named in the address bar, if this browser has it. */
        routeHash() {
            const match = /^#n-([a-z0-9]+)$/.exec(location.hash);
            if (!match) return false;

            const note = this.notes.find((candidate) => candidate.token === match[1]);
            if (!note) {
                this.notify("That note isn't in this browser.");
                return false;
            }
            if (note.id !== this.activeId) this.open(note.id);

            return true;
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

        notify(message, undo) {
            this.toast = { message, undo };
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => (this.toast = null), undo ? 6000 : 2400);
        },

        undoToast() {
            this.toast?.undo?.();
            this.toast = null;
        },

        async copyAndConfirm(text, button, message) {
            const copied = await copyText(text);

            this.flashed = button;
            clearTimeout(flashTimer);
            flashTimer = setTimeout(() => (this.flashed = null), 1400);
            this.notify(copied ? message : 'Copy was blocked by the browser');
        },

        share() {
            this.setHash();

            return this.copyAndConfirm(location.href, 'share', 'Share link copied');
        },

        copyMarkdown() {
            return this.copyAndConfirm(toMarkdown(this.active), 'copy', 'Copied as Markdown');
        },

        /* preferences */

        toggleTheme() {
            const theme = isDark() ? 'light' : 'dark';
            root.dataset.theme = theme;
            remember('notepad.theme', theme);
            this.dark = theme === 'dark';
        },

        toggleView() {
            this.notebook = !this.notebook;
            if (this.notebook) root.dataset.view = 'nb';
            else delete root.dataset.view;
            remember('notepad.view', this.notebook ? 'nb' : 'plain');
            this.focusNote();
        },

        dismissWelcome() {
            delete root.dataset.welcome;
            remember('notepad.welcome', '1');
        },
    };
}
