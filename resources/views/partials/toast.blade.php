{{-- The live regions stay in the page so screen readers hear each message. --}}
<div id="toasts">
    <div role="alert">
        <div id="notice" class="toast" hidden :hidden="!notice">
            <span x-text="notice?.message"></span>
            <button type="button" x-text="notice?.action" @click="noticeAction()">Reload</button>
        </div>
    </div>
    <div role="status">
        <div id="toast" class="toast" hidden :hidden="!toast">
            <span>
                <span x-text="toast?.message"></span>
                <small x-show="toast?.detail" x-text="toast?.detail" style="display: none"></small>
            </span>
            <button type="button" hidden :hidden="!toast?.undo" x-text="toast?.label || 'Undo'" @click="undoToast()">Undo</button>
        </div>
    </div>
</div>
