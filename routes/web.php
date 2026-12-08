<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'notepad')->name('home');

Route::get('/robots.txt', function () {
    $lines = config('seo.indexable')
        ? ['User-agent: *', 'Allow: /', '', 'Sitemap: '.rtrim(config('app.url'), '/').'/sitemap.xml']
        : ['User-agent: *', 'Disallow: /'];

    return response(implode("\n", $lines)."\n")
        ->header('Content-Type', 'text/plain; charset=UTF-8');
})->name('robots');

Route::get('/sitemap.xml', function () {
    // Built from APP_URL, like the canonical tag, not from the request host.
    $base = rtrim(config('app.url'), '/');

    return response()
        ->view('sitemap', ['urls' => [$base.'/']])
        ->header('Content-Type', 'application/xml; charset=UTF-8');
})->name('sitemap');
