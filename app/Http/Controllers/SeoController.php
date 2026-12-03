<?php

namespace App\Http\Controllers;

use App\Models\Properties\Project;
use App\Services\Seo;
use Illuminate\Http\Response;

/**
 * /sitemap.xml and /robots.txt. Both are registered before PageController's
 * `{project:slug}` catch-all so they are not treated as project slugs.
 */
class SeoController extends Controller
{
    /** Indexable fixed pages (route name => change frequency). Directors pages are left out (see Seo::NOINDEX_PAGES). */
    private const STATIC_ROUTES = [
        'home' => 'weekly',
        'properties' => 'weekly',
        'upcoming-properties' => 'weekly',
        'ongoing-properties' => 'weekly',
        'handover-properties' => 'monthly',
        'about' => 'monthly',
        'services' => 'monthly',
        'managingDirector' => 'yearly',
        'media' => 'weekly',
        'gallery' => 'monthly',
        'career' => 'weekly',
        'contact' => 'yearly',
        'privacy-policy' => 'yearly',
        'terms-of-service' => 'yearly',
        'refund-policy' => 'yearly',
    ];

    public function sitemap(): Response
    {
        $urls = [];

        foreach (self::STATIC_ROUTES as $name => $changefreq) {
            $urls[] = ['loc' => route($name), 'lastmod' => null, 'changefreq' => $changefreq];
        }

        Project::select('id', 'slug', 'project_type_id', 'updated_at')
            ->orderBy('id')
            ->get()
            ->each(function (Project $project) use (&$urls) {
                $urls[] = [
                    'loc' => Seo::project($project)['canonical'],
                    'lastmod' => $project->updated_at?->toAtomString(),
                    'changefreq' => 'weekly',
                ];
            });

        return response()
            ->view('seo.sitemap', ['urls' => $urls])
            ->header('Content-Type', 'application/xml; charset=UTF-8');
    }

    public function robots(): Response
    {
        $disallow = [
            // CMS and account pages (the CMS mixes /cms/* with flat paths like /property/add).
            '/dashboard', '/cms/', '/settings', '/property/', '/media/', '/gallery/', '/popup/',
            '/facility/', '/tag/', '/testimonial/', '/update/', '/save/', '/destroy/',
            '/login', '/register', '/forgot-password', '/reset-password', '/confirm-password',
            '/two-factor-challenge', '/email/', '/logout',
            '/chatbot', '/error-preview/',
        ];

        $lines = ['User-agent: *'];
        foreach ($disallow as $path) {
            $lines[] = 'Disallow: '.$path;
        }
        $lines[] = '';
        $lines[] = 'Sitemap: '.route('sitemap');

        return response(implode("\n", $lines)."\n")
            ->header('Content-Type', 'text/plain; charset=UTF-8');
    }
}
