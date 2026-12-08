<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'notepad')->name('home');

Route::get('/sitemap.xml', function () {
    // Built from APP_URL, like the canonical tag, not from the request host.
    $base = rtrim(config('app.url'), '/');

    return response()
        ->view('sitemap', ['urls' => [$base.'/']])
        ->header('Content-Type', 'application/xml; charset=UTF-8');
})->name('sitemap');
