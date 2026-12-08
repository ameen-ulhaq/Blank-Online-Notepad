<?php

/*
 * Default SEO values. Any view can override a key:
 * @extends('layouts.app', ['seo' => ['title' => '...']])
 */

return [
    'site_name' => 'Blank',
    'title' => 'Blank: Online Notepad That Works Offline',
    'description' => 'Free, clean online notepad with blocks, drawing and dark mode. Saves in your browser and works offline. No sign-up.',
    'keywords' => 'online notepad, offline notepad, notepad that works offline, free online notepad, online notepad with drawing',
    'robots' => 'index, follow',

    // While false, every page is noindex and robots.txt disallows everything,
    // whatever a view sets above.
    'indexable' => (bool) env('SEO_INDEXABLE', false),

    // Null means: APP_URL plus the request path.
    'canonical' => null,

    // Must match the --bg tokens in resources/css/app.css.
    'theme_color' => ['light' => '#eceae3', 'dark' => '#1b1b1a'],

    // Path under public/, 1200×630.
    'image' => '/og-image.png',
    'image_alt' => 'Blank, an online notepad that works offline',
    'locale' => 'en_US',
    'og_type' => 'website',
    'twitter_card' => 'summary_large_image',
];
