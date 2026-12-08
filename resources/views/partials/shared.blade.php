{{-- A note that arrived in a link. Nothing is saved until it is added. --}}
<dialog id="shared" x-ref="shared" aria-labelledby="sharedHeading" @close="closeShared()">
    <h2 id="sharedHeading">Open shared note</h2>
    <p>This note came inside the link. Add it to keep and edit it; your other notes stay as they are.</p>
    <div class="paper" :data-view="shared?.view === 'nb' ? 'nb' : null">
        <div class="name" x-text="shared?.title || 'Untitled'"></div>
        <div x-ref="preview"></div>
    </div>
    <div class="actions">
        <button type="button" @click="closeShared()">Not now</button>
        <button type="button" class="primary" @click="addShared()">Add to my notes</button>
    </div>
</dialog>
