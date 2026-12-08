<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @include('partials.seo')
    @include('partials.pwa')

    {{-- Applies saved choices before first paint, so nothing flashes or shifts. --}}
    <script>try{var d=document.documentElement,t=localStorage.getItem('notepad.theme');if(t)d.dataset.theme=t;if(localStorage.getItem('notepad.view')==='nb')d.dataset.view='nb';if(localStorage.getItem('notepad.welcome')!=='1')d.dataset.welcome=''}catch(e){document.documentElement.dataset.welcome=''}</script>

    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body @yield('body_attributes')>
    @yield('content')
</body>
</html>
