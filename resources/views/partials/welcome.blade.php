<div class="wrap" id="welcomeWrap">
    <section id="welcome" aria-labelledby="wTitle">
        <div class="wt">
            <strong id="wTitle" x-text="greeting">Welcome to your notepad.</strong>
            <button type="button" class="ib" title="Dismiss" aria-label="Dismiss" @click="dismissWelcome()">
                <x-icon name="x" />
            </button>
        </div>
        <p>A quiet place to write. Everything saves automatically in this browser.</p>
        <ul class="keys">
            <li><kbd>/</kbd> blocks</li>
            <li><kbd>#</kbd> <kbd>-</kbd> <kbd>1.</kbd> <kbd>[]</kbd> markdown</li>
            <li>select text to style</li>
            <li><kbd>/draw</kbd> sketch</li>
            <li><kbd>⋮⋮</kbd> drag to reorder</li>
        </ul>
    </section>
</div>
