{{-- The live region stays in the page so screen readers hear each message. --}}
<div role="status">
    <div id="toast" hidden :hidden="!toast">
        <span x-text="toast?.message"></span>
        <button type="button" hidden :hidden="!toast?.undo" @click="undoToast()">Undo</button>
    </div>
</div>
