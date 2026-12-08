<aside id="side" aria-label="Notes">
    <div class="sh">
        <label class="sf">
            <x-icon name="search" />
            <input id="q" x-ref="search" x-model="query" type="search" placeholder="Search notes" aria-label="Search notes" autocomplete="off">
        </label>
        <button type="button" id="new" class="ib" title="New note" aria-label="New note" @click="newNote()">
            <x-icon name="newnote" />
        </button>
    </div>
    <nav id="list" aria-label="Note list">
        <template x-for="note in visibleNotes" :key="note.id">
            <div class="item" :class="{ on: note.id === activeId }">
                <button type="button" class="open" :aria-current="note.id === activeId ? 'true' : null" @click="choose(note.id)">
                    <span class="t" :class="{ un: !note.title }" x-text="note.title || 'Untitled'"></span>
                    <span class="d" x-text="formatDate(note.updated)"></span>
                </button>
                <button type="button" class="x" title="Delete note" :aria-label="'Delete note ' + (note.title || 'Untitled')" @click="deleteNote(note.id)">
                    <x-icon name="x" />
                </button>
            </div>
        </template>
        <div class="none" x-show="!visibleNotes.length" style="display: none">No notes found</div>
    </nav>
    <div class="sb">
        <button type="button" title="Save all notes to a file" @click="exportNotes()">Export notes</button>
        <button type="button" title="Add notes from an exported file" @click="chooseImport()">Import notes</button>
        <input type="file" x-ref="file" accept=".json,application/json" hidden @change="importNotes()">
    </div>
</aside>
