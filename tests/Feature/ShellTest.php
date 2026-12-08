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
            ->assertSee('<main id="app"></main>', false);
    }

    public function test_home_has_valid_web_application_json_ld(): void
    {
        $html = $this->get('/')->getContent();

        preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $matches);
        $data = json_decode($matches[1] ?? '', true);

        $this->assertSame('https://schema.org', $data['@context'] ?? null);
        $this->assertSame('WebApplication', $data['@type'] ?? null);
        $this->assertSame('0', $data['offers']['price'] ?? null);
    }

    public function test_a_view_can_override_seo_defaults(): void
    {
        $html = view('partials.seo', ['seo' => ['title' => 'Other page']])->render();

        $this->assertStringContainsString('<title>Other page</title>', $html);
        $this->assertStringContainsString(config('seo.description'), $html);
    }

    public function test_nothing_is_indexable_when_the_flag_is_off(): void
    {
        config(['seo.indexable' => false]);

        $this->get('/')->assertSee('<meta name="robots" content="noindex, nofollow">', false);

        $override = view('partials.seo', ['seo' => ['robots' => 'index, follow']])->render();
        $this->assertStringContainsString('<meta name="robots" content="noindex, nofollow">', $override);

        $this->get('/robots.txt')
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent("User-agent: *\nDisallow: /\n");
    }

    public function test_everything_is_indexable_when_the_flag_is_on(): void
    {
        config(['seo.indexable' => true]);

        $this->get('/')->assertSee('<meta name="robots" content="index, follow">', false);

        $this->get('/robots.txt')
            ->assertOk()
            ->assertContent("User-agent: *\nAllow: /\n\nSitemap: https://blank.example/sitemap.xml\n");
    }

    public function test_sitemap_lists_the_home_page(): void
    {
        $response = $this->get('/sitemap.xml')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=UTF-8');

        $xml = simplexml_load_string($response->getContent());

        $this->assertSame('https://blank.example/', (string) $xml->url[0]->loc);
    }

    public function test_the_social_image_is_1200_by_630(): void
    {
        [$width, $height] = getimagesize(public_path(config('seo.image')));

        $this->assertSame([1200, 630], [$width, $height]);
    }
}
