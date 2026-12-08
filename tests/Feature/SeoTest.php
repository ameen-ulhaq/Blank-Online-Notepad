<?php

namespace Tests\Feature;

use DOMDocument;
use DOMXPath;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class SeoTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        config(['app.url' => 'https://blank.example']);
    }

    private function page(): DOMXPath
    {
        $document = new DOMDocument;
        libxml_use_internal_errors(true); // The parser does not know HTML5 or Alpine.
        $document->loadHTML('<?xml encoding="utf-8">'.$this->get('/')->assertOk()->getContent());
        libxml_clear_errors();

        return new DOMXPath($document);
    }

    /** @return list<string> The content of every element or attribute matched. */
    private function text(DOMXPath $page, string $query): array
    {
        return array_map(fn ($node) => trim(preg_replace('/\s+/u', ' ', $node->textContent)), iterator_to_array($page->query($query)));
    }

    /** @return array<string, array<string, mixed>> Structured data, by type. */
    private function structuredData(DOMXPath $page): array
    {
        $blocks = [];
        foreach ($this->text($page, '//script[@type="application/ld+json"]') as $json) {
            $data = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
            $this->assertSame('https://schema.org', $data['@context']);
            $blocks[$data['@type']] = $data;
        }

        return $blocks;
    }

    public function test_the_head_has_one_title_description_and_canonical(): void
    {
        $page = $this->page();

        $this->assertSame(['Blank: Online Notepad That Works Offline'], $this->text($page, '//head/title'));

        $description = $this->text($page, '//meta[@name="description"]/@content');
        $this->assertCount(1, $description);
        $this->assertLessThan(160, mb_strlen($description[0]));

        $this->assertSame(['https://blank.example/'], $this->text($page, '//link[@rel="canonical"]/@href'));
        $this->assertSame([], $this->text($page, '//meta[@name="keywords"]'));
    }

    public function test_social_tags_use_absolute_urls_and_describe_the_image(): void
    {
        $page = $this->page();
        $tag = fn (string $key) => $this->text($page, "//meta[@property='{$key}' or @name='{$key}']/@content");

        foreach (['og:type', 'og:site_name', 'og:title', 'og:description', 'twitter:card', 'twitter:title', 'twitter:description'] as $key) {
            $this->assertCount(1, $tag($key), $key);
        }
        $this->assertSame(['https://blank.example/'], $tag('og:url'));
        $this->assertSame(['https://blank.example/og-image.png'], $tag('og:image'));
        $this->assertSame(['https://blank.example/og-image.png'], $tag('twitter:image'));
        $this->assertSame(['1200'], $tag('og:image:width'));
        $this->assertSame(['630'], $tag('og:image:height'));
        $this->assertNotSame('', $tag('og:image:alt')[0]);
        $this->assertSame($tag('og:image:alt'), $tag('twitter:image:alt'));

        [$width, $height] = getimagesize(public_path('og-image.png'));
        $this->assertSame([1200, 630], [$width, $height]);
    }

    public function test_the_web_application_data_is_complete(): void
    {
        $app = $this->structuredData($this->page())['WebApplication'];

        $this->assertSame('Blank', $app['name']);
        $this->assertSame(config('seo.description'), $app['description']);
        $this->assertSame('Productivity', $app['applicationCategory']);
        $this->assertSame('Any', $app['operatingSystem']);
        $this->assertSame('0', $app['offers']['price']);
        $this->assertNotEmpty($app['browserRequirements']);
    }

    public function test_the_faq_data_matches_the_questions_on_the_page(): void
    {
        $page = $this->page();
        $questions = $this->structuredData($page)['FAQPage']['mainEntity'];

        $this->assertCount(5, $questions);
        $this->assertSame($this->text($page, '//section[@id="about"]//details/summary'), array_column($questions, 'name'));
        $this->assertSame(
            $this->text($page, '//section[@id="about"]//details/p'),
            array_map(fn (array $question) => $question['acceptedAnswer']['text'], $questions),
        );
    }

    public function test_a_page_without_the_questions_has_no_faq_data(): void
    {
        $this->assertStringNotContainsString('FAQPage', view('partials.seo')->render());
    }

    public function test_the_content_is_short_honest_and_has_the_only_h1(): void
    {
        $page = $this->page();
        $words = fn (string $text) => count(preg_split('/\s+/u', $text, flags: PREG_SPLIT_NO_EMPTY));

        $this->assertCount(1, $page->query('//h1'));
        $this->assertCount(1, $page->query('//section[@id="about"]//h1'));
        $this->assertSame(
            ['Offline first', 'Blocks and drawing', 'Notebook view', 'Share by link'],
            $this->text($page, '//section[@id="about"]//h3'),
        );

        $content = implode(' ', $this->text($page, '//section[@id="about"]//*[self::h1 or self::h2 or self::h3 or self::p or self::summary]'));
        $this->assertLessThan(400, $words($content));

        foreach (['online notepad', 'offline notepad', 'notepad that works offline', 'block notes'] as $phrase) {
            $this->assertStringContainsStringIgnoringCase($phrase, $content);
        }
        $this->assertDoesNotMatchRegularExpression('/\b(sync\w*|cloud)\b/i', $content);
    }

    /** @return array<string, array{bool, string, string}> */
    public static function indexing(): array
    {
        return [
            'off' => [false, 'noindex, nofollow', "User-agent: *\nDisallow: /\n"],
            'on' => [true, 'index, follow', "User-agent: *\nAllow: /\n\nSitemap: https://blank.example/sitemap.xml\n"],
        ];
    }

    #[DataProvider('indexing')]
    public function test_the_flag_decides_indexing_everywhere(bool $indexable, string $robots, string $robotsTxt): void
    {
        config(['seo.indexable' => $indexable]);

        $this->get('/')
            ->assertHeader('X-Robots-Tag', $robots)
            ->assertSee('<meta name="robots" content="'.$robots.'">', false);

        $this->get('/robots.txt')
            ->assertOk()
            ->assertHeader('X-Robots-Tag', $robots)
            ->assertContent($robotsTxt);

        $sitemap = $this->get('/sitemap.xml')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=UTF-8')
            ->assertHeader('X-Robots-Tag', $robots);
        $this->assertSame('https://blank.example/', (string) simplexml_load_string($sitemap->getContent())->url[0]->loc);

        $this->get('/up')->assertHeader('X-Robots-Tag', $robots);

        // A view cannot switch indexing on by itself.
        $override = view('partials.seo', ['seo' => ['robots' => 'index, follow']])->render();
        $this->assertStringContainsString('<meta name="robots" content="'.$robots.'">', $override);
    }

    public function test_no_static_file_hides_the_robots_or_sitemap_routes(): void
    {
        $this->assertFileDoesNotExist(public_path('robots.txt'));
        $this->assertFileDoesNotExist(public_path('sitemap.xml'));
    }
}
