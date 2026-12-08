@extends('layouts.app')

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
                contenteditable="plaintext-only" @input="editTitle()" @keydown.enter.prevent></div>
            <div id="blocks">
                <p class="ed-placeholder">The editor goes here.</p>
            </div>
            <div id="tail"></div>
        </div>
    </main>

    @include('partials.sidebar')
    @include('partials.toast')
@endsection
