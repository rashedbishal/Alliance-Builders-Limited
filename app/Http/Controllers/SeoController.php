<?php

namespace App\Http\Controllers;

use App\Models\Properties\Project;
use App\Services\Seo;
use Illuminate\Http\Response;

/**
 * /sitemap.xml, registered before PageController's `{project:slug}` catch-all
 * so it is not treated as a project slug. robots.txt is a static file in
 * public/ (Hostinger serves .txt files without reaching Laravel).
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
                    'loc' => Seo::projectUrl($project),
                    'lastmod' => $project->updated_at?->toAtomString(),
                    'changefreq' => 'weekly',
                ];
            });

        return response()
            ->view('seo.sitemap', ['urls' => $urls])
            ->header('Content-Type', 'application/xml; charset=UTF-8');
    }
}
