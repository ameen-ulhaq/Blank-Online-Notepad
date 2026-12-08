<header id="bar">
    <span id="state" class="ib" role="status" title="Saved" aria-label="Saved"
        :class="{ busy, off: !persistent || unwritten }" :title="status" :aria-label="status">
        <x-icon name="saved" class="s-ok" />
        <x-icon name="spin" class="s-busy" />
        <x-icon name="unsaved" class="s-off" />
    </span>
    <button type="button" id="newtop" class="ib" title="New note" aria-label="New note" @click="newNote()">
        <x-icon name="newnote" />
    </button>
    <button type="button" id="view" class="ib" title="Notebook view" aria-label="Toggle notebook view" aria-pressed="false"
        :class="{ on: notebook }" :title="notebook ? 'Plain view' : 'Notebook view'" :aria-pressed="notebook.toString()" @click="toggleView()">
        <svg class="i" aria-hidden="true" focusable="false"><use href="#i-book" :href="notebook ? '#i-page' : '#i-book'"/></svg>
    </button>
    <button type="button" id="share" class="ib" title="Copy share link" aria-label="Copy share link" @click="share()">
        <svg class="i" aria-hidden="true" focusable="false"><use href="#i-share" :href="flashed === 'share' ? '#i-check' : '#i-share'"/></svg>
    </button>
    <button type="button" id="copy" class="ib" title="Copy as Markdown" aria-label="Copy as Markdown" @click="copyMarkdown()">
        <svg class="i" aria-hidden="true" focusable="false"><use href="#i-copy" :href="flashed === 'copy' ? '#i-check' : '#i-copy'"/></svg>
    </button>
    <button type="button" id="theme" class="ib" title="Toggle theme" aria-label="Toggle theme"
        :title="dark ? 'Switch to light' : 'Switch to dark'" @click="toggleTheme()">
        <svg class="i" aria-hidden="true" focusable="false"><use href="#i-moon" :href="dark ? '#i-sun' : '#i-moon'"/></svg>
    </button>
    <span class="vr"></span>
    <button type="button" id="tog" x-ref="toggle" class="ib" title="Notes" aria-label="Notes" aria-controls="side" aria-expanded="false"
        :aria-expanded="sideOpen.toString()" @click="setSide(!sideOpen)">
        <x-icon name="panel" />
    </button>
</header>
