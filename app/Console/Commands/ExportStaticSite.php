<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Vite;

class ExportStaticSite extends Command
{
    protected $signature = 'blank:export {--path=dist : Folder to write, relative to the project}';

    protected $description = 'Render the site into static files, for hosts that run no PHP (GitHub Pages)';

    public function handle(Kernel $kernel): int
    {
        $url = rtrim((string) config('app.url'), '/');
        $parts = parse_url($url);
        $host = $parts['host'] ?? '';

        if (($parts['scheme'] ?? '') !== 'https' || $host === '' || in_array($host, ['localhost', '127.0.0.1', '::1', '[::1]'], true) || str_ends_with($host, '.localhost') || str_ends_with($host, '.test')) {
            $this->error("APP_URL must be the public https address, not \"{$url}\". Every canonical, sitemap and share URL is built from it.");

            return self::FAILURE;
        }

        if (! is_file(public_path('build/manifest.json')) || ! is_file(public_path('sw.js'))) {
            $this->error('Run npm run build first: public/build and public/sw.js are missing.');

            return self::FAILURE;
        }

        $target = str_starts_with($this->option('path'), '/') ? $this->option('path') : base_path($this->option('path'));
        $target = rtrim($target, '/');

        // Emptying a folder is only safe for one that cannot hold the project.
        if ($target === '' || str_starts_with(base_path().'/', $target.'/') || str_starts_with(public_path().'/', $target.'/')) {
            $this->error("Refusing to empty {$target}.");

            return self::FAILURE;
        }

        // Scripts and styles are named by path, so the page works on whichever
        // address serves it (the custom domain, or github.io while DNS settles).
        // Canonical and social URLs stay absolute: they are built from APP_URL.
        Vite::createAssetPathsUsing(fn (string $path) => '/'.ltrim($path, '/'));

        File::deleteDirectory($target);
        File::ensureDirectoryExists($target);

        $indexable = (bool) config('seo.indexable');

        $pages = ['/' => 'index.html', '/robots.txt' => 'robots.txt'];
        // While the site is not indexable there is nothing to list.
        if ($indexable) {
            $pages['/sitemap.xml'] = 'sitemap.xml';
        }

        foreach ($pages as $path => $file) {
            File::put("{$target}/{$file}", $this->render($kernel, $url.$path, 200));
        }

        // A path that matches no route gives the app's own 404 page.
        File::put("{$target}/404.html", $this->render($kernel, $url.'/page-not-found', 404));

        // What the server would send as is. index.php and .htaccess are for PHP hosts.
        foreach (File::allFiles(public_path(), true) as $file) {
            $relative = $file->getRelativePathname();
            if (in_array($relative, ['index.php', '.htaccess', 'robots.txt', 'sitemap.xml', 'hot', 'build/manifest.json'], true) || str_starts_with($relative, 'storage/')) {
                continue;
            }
            File::ensureDirectoryExists(dirname("{$target}/{$relative}"));
            File::copy($file->getPathname(), "{$target}/{$relative}");
        }

        File::put("{$target}/CNAME", $host."\n");
        File::put("{$target}/.nojekyll", '');

        $count = count(File::allFiles($target, true));
        $this->info("Wrote {$count} files to {$target} for {$url} (".($indexable ? 'indexable' : 'noindex').').');

        return self::SUCCESS;
    }

    private function render(Kernel $kernel, string $url, int $status): string
    {
        $response = $kernel->handle(Request::create($url));

        if ($response->getStatusCode() !== $status) {
            throw new \RuntimeException("{$url} answered {$response->getStatusCode()}, expected {$status}.");
        }

        return $response->getContent();
    }
}
