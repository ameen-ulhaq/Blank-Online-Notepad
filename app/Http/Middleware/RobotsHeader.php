<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Says the same as the robots meta tag in a header, which also covers responses
 * that are not HTML, such as the sitemap.
 */
class RobotsHeader
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Robots-Tag', config('seo.indexable') ? config('seo.robots') : 'noindex, nofollow');

        return $response;
    }
}
