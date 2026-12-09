<?php

namespace Tests\Feature;

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** The static export that GitHub Pages serves. Needs `npm run build` first, like every page test. */
class ExportTest extends TestCase
{
    private const URL = 'https://blank-online-notepad.example.com';

    private string $dist;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dist = sys_get_temp_dir().'/blank-export-'.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dist);

        parent::tearDown();
    }

    private function export(bool $indexable = false, string $url = self::URL): int
    {
        config(['app.url' => $url, 'seo.indexable' => $indexable]);

        return Artisan::call('blank:export', ['--path' => $this->dist]);
    }

    private function read(string $file): string
    {
        return file_get_contents("{$this->dist}/{$file}");
    }

    /** @return list<string> */
    private function files(): array
    {
        return array_map(fn ($file) => $file->getRelativePathname(), File::allFiles($this->dist, true));
    }

    public function test_every_expected_file_is_written(): void
    {
        $this->assertSame(0, $this->export(true));

        foreach (['index.html', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', '404.html', 'sw.js', 'og-image.png', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', '.nojekyll'] as $file) {
            $this->assertFileExists("{$this->dist}/{$file}");
        }
        $this->assertDirectoryExists("{$this->dist}/build/assets");
        $this->assertDirectoryExists("{$this->dist}/brand");
        $this->assertSame('', $this->read('.nojekyll'));
        $this->assertSame("blank-online-notepad.example.com\n", $this->read('CNAME'));

        foreach (['index.php', '.htaccess'] as $file) {
            $this->assertFileDoesNotExist("{$this->dist}/{$file}");
        }
    }

    public function test_nothing_points_at_a_local_address(): void
    {
        $this->export(true);

        foreach ($this->files() as $file) {
            $text = $this->read($file);
            if (str_starts_with($file, 'build/assets/') && str_ends_with($file, '.js')) {
                // Dexie's own check for whether it runs on a local address.
                $text = preg_replace('~/\^\(http\|https\):\\\\/\\\\/\(localhost\|127\\\\\.0\\\\\.0\\\\\.1\)/~', '', $text);
            }

            $this->assertStringNotContainsString('localhost', $text, $file);
            $this->assertStringNotContainsString('127.0.0.1', $text, $file);
        }
    }

    public function test_the_export_refuses_a_local_or_insecure_address(): void
    {
        foreach (['http://localhost:8000', 'https://127.0.0.1', 'http://blank.example.com', 'blank.example.com'] as $url) {
            $this->assertSame(1, $this->export(true, $url), $url);
            $this->assertDirectoryDoesNotExist($this->dist);
        }
    }

    public function test_addresses_are_absolute_production_urls(): void
    {
        $this->export(true);
        $html = $this->read('index.html');

        $this->assertStringContainsString('<link rel="canonical" href="'.self::URL.'/">', $html);
        $this->assertStringContainsString('<meta property="og:url" content="'.self::URL.'/">', $html);
        $this->assertStringContainsString('<meta property="og:image" content="'.self::URL.'/og-image.png">', $html);
        $this->assertStringContainsString('<meta name="twitter:image" content="'.self::URL.'/og-image.png">', $html);

        preg_match_all('~<script type="application/ld\+json">(.*?)</script>~s', $html, $blocks);
        $this->assertNotEmpty($blocks[1]);
        foreach ($blocks[1] as $json) {
            $data = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
            if ($data['@type'] === 'WebApplication') {
                $this->assertSame(self::URL.'/', $data['url']);
                $this->assertSame(self::URL.'/og-image.png', $data['image']);
            }
        }

        $this->assertStringContainsString('<loc>'.self::URL.'/</loc>', $this->read('sitemap.xml'));
        $this->assertStringContainsString('Sitemap: '.self::URL.'/sitemap.xml', $this->read('robots.txt'));
    }

    public function test_indexing_is_off_without_headers_while_the_flag_is_false(): void
    {
        $this->export(false);

        $this->assertStringContainsString('<meta name="robots" content="noindex, nofollow">', $this->read('index.html'));
        $this->assertStringContainsString('<meta name="robots" content="noindex, nofollow">', $this->read('404.html'));
        $this->assertSame("User-agent: *\nDisallow: /\n", $this->read('robots.txt'));
        $this->assertFileDoesNotExist("{$this->dist}/sitemap.xml");
    }

    public function test_indexing_is_on_when_the_flag_is_true(): void
    {
        $this->export(true);

        $html = $this->read('index.html');
        $this->assertStringContainsString('<meta name="robots" content="index, follow">', $html);
        $this->assertStringNotContainsString('noindex', $html);
        $this->assertStringContainsString('Allow: /', $this->read('robots.txt'));
        $this->assertStringNotContainsString('Disallow', $this->read('robots.txt'));
        $this->assertFileExists("{$this->dist}/sitemap.xml");
        // The friendly 404 is never worth indexing.
        $this->assertStringContainsString('noindex', $this->read('404.html'));
    }

    public function test_the_404_page_is_friendly_and_does_not_load_the_app(): void
    {
        $this->export();
        $html = $this->read('404.html');

        $this->assertStringContainsString('<h1>Page not found</h1>', $html);
        $this->assertStringContainsString('href="/"', $html);
        $this->assertStringNotContainsString('/build/', $html);
    }

    public function test_the_manifest_and_every_icon_resolve(): void
    {
        $this->export();
        $manifest = json_decode($this->read('manifest.webmanifest'), true, flags: JSON_THROW_ON_ERROR);

        foreach ($manifest['icons'] as $icon) {
            $this->assertFileExists($this->dist.$icon['src'], $icon['src']);
        }

        $html = $this->read('index.html');

        // Scripts and styles go by path, never by the production address.
        preg_match_all('~<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"~', $html, $assets);
        $this->assertNotEmpty(array_filter($assets[1], fn ($u) => str_starts_with($u, '/build/')));
        foreach ($assets[1] as $url) {
            if (str_contains($url, '/build/')) {
                $this->assertStringStartsWith('/build/', $url);
            }
        }

        preg_match_all('~(?:href|src|content)="(/[^"/][^"]*)"~', $html, $links);
        foreach (array_unique($links[1]) as $path) {
            if (str_starts_with($path, '/#')) {
                continue;
            }
            $this->assertFileExists($this->dist.strtok($path, '?#'), $path);
        }
    }

    public function test_the_service_worker_precaches_exactly_what_was_exported(): void
    {
        $this->export();
        $worker = $this->read('sw.js');

        $this->assertSame(1, preg_match('~const PRECACHE = (\[.*?\]);~s', $worker, $precache));
        $this->assertSame(1, preg_match('~const ENTRIES = (\[.*?\]);~s', $worker, $entries));
        $precache = json_decode($precache[1], true, flags: JSON_THROW_ON_ERROR);
        $entries = json_decode($entries[1], true, flags: JSON_THROW_ON_ERROR);

        $this->assertContains('/', $precache);
        foreach ($precache as $url) {
            $this->assertFileExists($this->dist.($url === '/' ? '/index.html' : $url), $url);
        }

        // Every built file the app needs is on the list, and nothing else under /build.
        $built = array_values(array_filter($this->files(), fn ($f) => str_starts_with($f, 'build/')));
        $listed = array_values(array_map(fn ($u) => substr($u, 1), array_filter($precache, fn ($u) => str_starts_with($u, '/build/'))));
        $this->assertEqualsCanonicalizing($built, $listed);

        // The page names this build's hashed files, which is what the install checks.
        $this->assertNotEmpty($entries);
        $html = $this->read('index.html');
        foreach ($entries as $entry) {
            $this->assertStringContainsString($entry, $html);
        }
    }

    public function test_the_site_sets_no_cookies(): void
    {
        $kernel = $this->app->make(Kernel::class);
        $this->assertNotContains(StartSession::class, $kernel->getMiddlewareGroups()['web']);

        foreach (['/', '/robots.txt', '/sitemap.xml', '/nothing-here'] as $path) {
            $response = $this->get($path);
            $this->assertEmpty($response->headers->getCookies(), $path);
            $this->assertNull($response->headers->get('Set-Cookie'), $path);
        }
    }
}
