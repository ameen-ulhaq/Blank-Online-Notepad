@php
    $meta = array_replace(config('seo'), $seo ?? []);
    $base = rtrim(config('app.url'), '/');
    $canonical = $meta['canonical'] ?? $base.'/'.ltrim(request()->path(), '/');
    $image = $base.'/'.ltrim($meta['image'], '/');
    $robots = config('seo.indexable') ? $meta['robots'] : 'noindex, nofollow';

    // Built in PHP because Blade would read "@context" as a directive.
    $jsonLd = [
        '@context' => 'https://schema.org',
        '@type' => 'WebApplication',
        'name' => $meta['site_name'],
        'url' => $canonical,
        'description' => $meta['description'],
        'image' => $image,
        'applicationCategory' => 'Productivity',
        'operatingSystem' => 'Any',
        'browserRequirements' => 'Requires JavaScript and a modern web browser.',
        'featureList' => 'Works offline',
        'isAccessibleForFree' => true,
        'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'USD'],
    ];

    // Only where the same questions and answers are on the page.
    $faqLd = $meta['show_faq'] ? [
        '@context' => 'https://schema.org',
        '@type' => 'FAQPage',
        'mainEntity' => array_map(fn (array $item) => [
            '@type' => 'Question',
            'name' => $item['question'],
            'acceptedAnswer' => ['@type' => 'Answer', 'text' => $item['answer']],
        ], $meta['faq']),
    ] : null;

    $encode = fn (array $data) => json_encode($data, JSON_HEX_TAG | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
@endphp
<title>{{ $meta['title'] }}</title>
<meta name="description" content="{{ $meta['description'] }}">
<meta name="robots" content="{{ $robots }}">
<link rel="canonical" href="{{ $canonical }}">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="{{ $meta['theme_color']['light'] }}">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="{{ $meta['theme_color']['dark'] }}">

<meta property="og:type" content="{{ $meta['og_type'] }}">
<meta property="og:site_name" content="{{ $meta['site_name'] }}">
<meta property="og:locale" content="{{ $meta['locale'] }}">
<meta property="og:title" content="{{ $meta['title'] }}">
<meta property="og:description" content="{{ $meta['description'] }}">
<meta property="og:url" content="{{ $canonical }}">
<meta property="og:image" content="{{ $image }}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{{ $meta['image_alt'] }}">

<meta name="twitter:card" content="{{ $meta['twitter_card'] }}">
<meta name="twitter:title" content="{{ $meta['title'] }}">
<meta name="twitter:description" content="{{ $meta['description'] }}">
<meta name="twitter:image" content="{{ $image }}">
<meta name="twitter:image:alt" content="{{ $meta['image_alt'] }}">

<script type="application/ld+json">{!! $encode($jsonLd) !!}</script>
@if ($faqLd)
<script type="application/ld+json">{!! $encode($faqLd) !!}</script>
@endif
