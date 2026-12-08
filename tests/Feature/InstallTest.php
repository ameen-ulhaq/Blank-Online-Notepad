<?php

namespace Tests\Feature;

use Tests\TestCase;

class InstallTest extends TestCase
{
    public function test_the_page_has_what_installing_needs(): void
    {
        $response = $this->get('/')->assertOk();

        foreach ([
            '<link rel="manifest" href="/manifest.webmanifest">',
            '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
            '<meta name="apple-mobile-web-app-capable" content="yes">',
            '<meta name="mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-title" content="Blank">',
        ] as $tag) {
            $response->assertSee($tag, false);
        }
    }

    public function test_the_manifest_and_its_icons_are_sound(): void
    {
        $manifest = json_decode(file_get_contents(public_path('manifest.webmanifest')), true, flags: JSON_THROW_ON_ERROR);

        $this->assertSame('Blank', $manifest['name']);
        $this->assertSame('standalone', $manifest['display']);
        $this->assertSame('/', $manifest['scope']);
        $this->assertSame(config('seo.theme_color.light'), $manifest['theme_color']);
        $this->assertSame(config('seo.theme_color.light'), $manifest['background_color']);

        $found = [];
        foreach ($manifest['icons'] as $icon) {
            [$width, $height] = getimagesize(public_path($icon['src']));
            $this->assertSame($icon['sizes'], "{$width}x{$height}", $icon['src']);
            $found[] = $icon['sizes'].' '.($icon['purpose'] ?? 'any');
        }
        $this->assertSame(['192x192 any', '512x512 any', '512x512 maskable'], $found);

        $this->assertSame(180, getimagesize(public_path('apple-touch-icon.png'))[0]);
    }
}
