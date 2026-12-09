{{-- Floats over the page, so it takes no space and moves nothing. The text is a plain line
     in the HTML; the greeting for the time of day replaces it when the script loads. --}}
<div id="welcomeWrap" x-show="greetingState !== 'gone'">
    <section id="welcome" aria-labelledby="wTitle" :class="{ out: greetingState === 'out' }">
        <div class="wt">
            <strong id="wTitle" x-text="greeting">Welcome to your notepad.</strong>
            <button type="button" class="ib" title="Dismiss" aria-label="Dismiss" tabindex="-1" @mousedown.prevent @click="dismissGreeting()">
                <x-icon name="x" />
            </button>
        </div>
        <p>A quiet place to write. Notes save automatically in this browser.</p>
        <ul class="keys">
            <li><kbd>/</kbd> blocks</li>
            <li><kbd>#</kbd> <kbd>-</kbd> <kbd>1.</kbd> <kbd>[]</kbd> markdown</li>
            <li>select text to style</li>
            <li><kbd>/draw</kbd> sketch</li>
            <li><kbd>⋮⋮</kbd> drag to reorder</li>
        </ul>
    </section>
</div>
