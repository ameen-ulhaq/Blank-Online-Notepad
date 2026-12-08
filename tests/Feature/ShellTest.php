<?php

namespace Tests\Feature;

use Tests\TestCase;

class ShellTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        config(['app.url' => 'https://blank.example']);
    }

    public function test_home_renders_the_shell_with_seo_tags(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee('<html lang="en">', false)
            ->assertSee('<title>Blank: Online Notepad That Works Offline</title>', false)
            ->assertSee('<meta name="description" content="'.config('seo.description').'">', false)
            ->assertSee('<link rel="canonical" href="https://blank.example/">', false)
            ->assertSee('<meta property="og:image" content="https://blank.example/og-image.png">', false)
            ->assertSee('<meta name="twitter:card" content="summary_large_image">', false)
            ->assertSee('<main id="app">', false);
    }

    public function test_a_view_can_override_seo_defaults(): void
    {
        $html = view('partials.seo', ['seo' => ['title' => 'Other page']])->render();

        $this->assertStringContainsString('<title>Other page</title>', $html);
        $this->assertStringContainsString(config('seo.description'), $html);
    }
}
