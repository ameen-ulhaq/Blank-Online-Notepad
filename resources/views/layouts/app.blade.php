<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @include('partials.seo')

    {{-- Applies a saved theme and view before first paint, so neither flashes. --}}
    <script>try{var t=localStorage.getItem('notepad.theme');if(t)document.documentElement.dataset.theme=t;if(localStorage.getItem('notepad.view')==='nb')document.documentElement.dataset.view='nb'}catch(e){}</script>

    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body>
    @yield('content')
</body>
</html>
