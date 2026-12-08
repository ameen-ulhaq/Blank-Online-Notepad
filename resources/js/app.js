import Alpine from 'alpinejs';
import { welcomeDoc } from './editor/seed.js';
import { notepad } from './notepad.js';
import { createMemoryNoteStore } from './store/memory-note-store.js';
import { createNote } from './store/note-store.js';

// A fixed token, so reloading the welcome note's link still finds it.
const store = createMemoryNoteStore([createNote({ title: 'Welcome', token: 'welcome0', doc: welcomeDoc() })]);

Alpine.data('notepad', () => notepad(store));

window.Alpine = Alpine;

Alpine.start();
