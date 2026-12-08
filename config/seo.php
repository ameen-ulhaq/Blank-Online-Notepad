<?php

/*
 * Default SEO values. Any view can override a key:
 * @extends('layouts.app', ['seo' => ['title' => '...']])
 */

return [
    'site_name' => 'Blank',
    'title' => 'Blank: Online Notepad That Works Offline',
    'description' => 'Free, clean online notepad with blocks, drawing and dark mode. Saves in your browser and works offline. No sign-up.',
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

    // Shown under the editor, and repeated as FAQPage structured data on pages
    // that set 'show_faq'.
    'show_faq' => false,
    'faq' => [
        [
            'question' => 'Where are my notes stored?',
            'answer' => 'In this browser, on this device. Clearing the site’s data deletes them, and they do not appear in other browsers or on other devices.',
        ],
        [
            'question' => 'Does it work offline?',
            'answer' => 'Yes. Open the page once while connected. After that you can write, draw and reload with no connection.',
        ],
        [
            'question' => 'How do I back up my notes?',
            'answer' => 'Open the notes panel and choose Export notes to save a file. Import notes reads it back, here or in another browser.',
        ],
        [
            'question' => 'Is it free?',
            'answer' => 'Yes. Blank is free to use and needs no account.',
        ],
        [
            'question' => 'How does sharing work?',
            'answer' => 'Copy link puts the note inside the link itself. Anyone with the link can read it, and it cannot be taken back. For a very large note, Blank offers a file instead.',
        ],
    ],
];
