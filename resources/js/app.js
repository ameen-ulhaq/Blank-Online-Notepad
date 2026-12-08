import Alpine from 'alpinejs';
import { notepad } from './notepad.js';
import { openStore } from './store/open-store.js';

Alpine.data('notepad', () => notepad(openStore));

window.Alpine = Alpine;

Alpine.start();
