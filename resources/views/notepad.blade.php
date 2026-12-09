@extends('layouts.app', ['seo' => ['show_faq' => true]])

@section('body_attributes')
x-data="notepad" :class="{ 'side-open': sideOpen }"
@mousedown.document="closeSideFromOutside($event)"
@keydown.escape.document="escapeSide()"
@hashchange.window="routeHash()"
@endsection

@section('content')
    @include('partials.icons')

    <main id="app">
        @include('partials.topbar')
        @include('partials.welcome')

        <div id="page">
            {{-- Not an <h1>: the page's one heading belongs to the content section. --}}
            <div id="title" x-ref="title" data-ph="Untitled" role="textbox" aria-label="Note title" spellcheck="false"
                contenteditable="plaintext-only" @input="editTitle()" @blur="restoreTitle()"
                @keydown.enter.prevent="focusBody()" @keydown.arrow-down.prevent="focusBody()"></div>
            <div id="blocks" x-ref="blocks"></div>
            <div id="tail" @click="continueBelow()"></div>
        </div>

        @include('partials.about')
    </main>

    @include('partials.sidebar')
    @include('partials.editor-popups')
    @include('partials.toast')
    @include('partials.shared')
@endsection
