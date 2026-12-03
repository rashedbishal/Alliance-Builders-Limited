<?php

namespace App\Services;

use App\Models\Config\PageContent;
use App\Models\Config\SiteSetting;
use App\Models\Properties\Project;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\Str;

/**
 * Builds the `seo` Inertia prop: the title, meta description, canonical URL,
 * share image and robots directive of a page. app.blade.php prints it into the
 * server-sent HTML (so crawlers and link previews see it without running JS),
 * and resources/js/components/Seo.tsx keeps it in sync on client navigation.
 */
class Seo
{
    public const SITE_NAME = 'Alliance Builders Limited';

    public const INDEX = 'index, follow, max-image-preview:large';

    public const NOINDEX = 'noindex, nofollow';

    /** Title/description limits enforced by the CMS (roughly what Google shows). */
    public const TITLE_MAX = 60;

    public const DESCRIPTION_MAX = 160;

    /**
     * Public pages with built-in defaults, keyed as stored in the `seo` PageContent
     * section, where the CMS (Page Content → SEO) can override title and description.
     */
    public const PAGES = [
        'home' => [
            'label' => 'Home',
            'title' => 'Real Estate Developer in Dhaka, Bangladesh',
            'description' => 'Alliance Builders Ltd. is a Dhaka-based real estate developer building quality residential and commercial projects since 2013. REHAB member, ISO 9001:2015.',
        ],
        'about' => [
            'label' => 'About',
            'title' => 'About Us',
            'description' => 'Since 2013, Alliance Builders Ltd. has built quality homes and commercial buildings in Dhaka, with sound construction, fair dealings and on-time handover.',
        ],
        'services' => [
            'label' => 'Services',
            'title' => 'Our Services',
            'description' => 'Residential sales, commercial real estate, investment services, property search, valuation and legal assistance from Alliance Builders Ltd.',
        ],
        'properties' => [
            'label' => 'Properties (all)',
            'title' => 'Properties – Apartments & Commercial Projects',
            'description' => 'Browse upcoming, ongoing and handed-over apartment and commercial projects by Alliance Builders Ltd. in Dhaka and across Bangladesh.',
        ],
        'upcoming' => [
            'label' => 'Upcoming Projects',
            'title' => 'Upcoming Projects',
            'description' => 'Upcoming residential and commercial projects by Alliance Builders Ltd. Book early in our next developments in Dhaka and across Bangladesh.',
        ],
        'ongoing' => [
            'label' => 'Ongoing Projects',
            'title' => 'Ongoing Projects',
            'description' => 'Apartment and commercial projects by Alliance Builders Ltd. currently under construction in Dhaka and across Bangladesh.',
        ],
        'handover' => [
            'label' => 'Handover Projects',
            'title' => 'Handed-Over Projects',
            'description' => 'Completed and handed-over residential and commercial projects by Alliance Builders Ltd.',
        ],
        'managing_director' => [
            'label' => "MD's Message",
            'title' => 'Message from the Managing Director',
            'description' => 'A message from the Managing Director of Alliance Builders Ltd.',
        ],
        'media' => [
            'label' => 'Media',
            'title' => 'Media Coverage & News',
            'description' => 'News, press coverage and media features about Alliance Builders Ltd. and its projects.',
        ],
        'gallery' => [
            'label' => 'Gallery',
            'title' => 'Gallery',
            'description' => 'Photos and videos of Alliance Builders Ltd. project handovers, inaugurations, construction progress and events.',
        ],
        'career' => [
            'label' => 'Career',
            'title' => 'Careers',
            'description' => 'Join Alliance Builders Ltd. See open positions and apply online.',
        ],
        'contact' => [
            'label' => 'Contact',
            'title' => 'Contact Us',
            'description' => 'Get in touch with Alliance Builders Ltd. about apartments, commercial space or investment. Call, email or send us a message.',
        ],
        'directors' => [
            'label' => 'Directors',
            'title' => 'Board of Directors',
            'description' => 'Meet the board of directors of Alliance Builders Ltd.',
        ],
    ];

    /** Office address and social profiles for the Organization schema; keep in sync with components/Footer.tsx. */
    public const ADDRESS = [
        'streetAddress' => 'House# 640 (1st Floor), West Kazipara, Mirpur',
        'addressLocality' => 'Dhaka',
        'postalCode' => '1216',
        'addressCountry' => 'BD',
    ];

    public const SOCIAL_PROFILES = [
        'https://www.facebook.com/alliancebuilderslimited/',
        'https://x.com/alliancedhaka',
        'https://www.instagram.com/allianceconstructionbd/',
        'https://www.linkedin.com/company/alliance-builders-ltd/',
        'https://www.youtube.com/@shahid549',
    ];

    /** Pages kept out of search results (and the sitemap): their content is still placeholder. */
    public const NOINDEX_PAGES = ['directors'];

    /** SEO for a public page (a PAGES key, or any other key with `$overrides`); `$overrides` win over the CMS and the built-in defaults. */
    public static function page(string $key, array $overrides = []): array
    {
        $cms = PageContent::get('seo')[$key] ?? [];
        $defaults = self::PAGES[$key] ?? ['title' => '', 'description' => ''];

        return self::build([
            'title' => self::filled($cms['title'] ?? null) ?? $defaults['title'],
            'description' => self::filled($cms['description'] ?? null) ?? $defaults['description'],
            'robots' => in_array($key, self::NOINDEX_PAGES, true) ? self::NOINDEX : self::INDEX,
            ...$overrides,
        ]);
    }

    /** SEO for a property or hotel; the canonical URL is the hotel route for hotels. */
    public static function project(Project $project): array
    {
        $meta = $project->metadata()->first();
        $location = $project->location?->name;

        $description = self::filled($meta?->meta_description)
            ?? self::filled(self::plain($project->description))
            ?? $project->name.' by Alliance Builders Ltd.'
                .($project->address ? ', '.$project->address : ($location ? ' in '.$location : '')).'.';

        $title = $project->name.($location && ! Str::contains($project->name, $location) ? ', '.$location : '');
        $url = self::projectUrl($project);
        $image = self::absolute(self::filled($meta?->meta_og_image) ?? $project->image?->path);
        $isHotel = $project->project_type_id === 4;

        $place = array_filter([
            // Hotels are Hotel; apartment projects (with bedroom details) ApartmentComplex; anything else a generic Place.
            '@type' => $isHotel ? 'Hotel' : (self::filled($project->details?->bedroom) ? 'ApartmentComplex' : 'Place'),
            '@id' => $url.'#place',
            'name' => $project->name,
            'url' => $url,
            'description' => self::plain($project->description) ?: null,
            'image' => $image,
            'address' => array_filter([
                '@type' => 'PostalAddress',
                'streetAddress' => self::filled($project->address),
                'addressRegion' => $location,
                'addressCountry' => 'BD',
            ]),
            'hasMap' => self::filled($project->google_map_url),
        ]);

        return self::build([
            'title' => $title,
            'description' => $description,
            'image' => $image,
            'canonical' => $url,
            'schema' => [
                $place,
                [
                    '@type' => 'BreadcrumbList',
                    'itemListElement' => [
                        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => route('home')],
                        ...($isHotel ? [] : [['@type' => 'ListItem', 'position' => 2, 'name' => 'Properties', 'item' => route('properties')]]),
                        ['@type' => 'ListItem', 'position' => $isHotel ? 2 : 3, 'name' => $project->name, 'item' => $url],
                    ],
                ],
            ],
        ]);
    }

    /** The one public URL of a project: the hotel route for hotels, the root slug route otherwise. */
    public static function projectUrl(Project $project): string
    {
        return $project->project_type_id === 4
            ? route('hotel-details', $project->slug)
            : route('propertyDetails', $project->slug);
    }

    /** Shared default: any page that does not set its own `seo` prop is kept out of search results. */
    public static function fallback(): array
    {
        return self::build(['title' => '', 'robots' => self::NOINDEX]);
    }

    /**
     * @param  array{title?: string, description?: string|null, image?: string|null, canonical?: string|null, robots?: string, type?: string, schema?: array}  $seo
     */
    private static function build(array $seo): array
    {
        $title = trim($seo['title'] ?? '');
        $robots = $seo['robots'] ?? self::INDEX;

        // JSON-LD (schema.org) only on indexable pages: the company on every one, plus any page-specific items.
        $schema = $robots === self::INDEX
            ? ['@context' => 'https://schema.org', '@graph' => [self::organization(), ...($seo['schema'] ?? [])]]
            : null;

        return [
            'title' => $title,
            'full_title' => $title === '' ? self::SITE_NAME : $title.' | '.self::SITE_NAME,
            'description' => Str::limit(self::plain($seo['description'] ?? null), self::DESCRIPTION_MAX - 1, '…', preserveWords: true),
            'canonical' => $seo['canonical'] ?? url()->current(),
            'image' => self::absolute($seo['image'] ?? null) ?? self::defaultImage(),
            'type' => $seo['type'] ?? 'website',
            'robots' => $robots,
            'site_name' => self::SITE_NAME,
            'schema' => $schema,
        ];
    }

    private static function organization(): array
    {
        $settings = SiteSetting::find(1);

        return array_filter([
            '@type' => 'HomeAndConstructionBusiness',
            '@id' => route('home').'#organization',
            'name' => self::SITE_NAME,
            'alternateName' => 'Alliance Builders Ltd.',
            'url' => route('home'),
            'logo' => self::logo(),
            'image' => self::defaultImage(),
            'foundingDate' => '2013',
            'telephone' => self::filled($settings?->header_phone),
            'email' => self::filled($settings?->footer_email),
            'address' => ['@type' => 'PostalAddress', ...self::ADDRESS],
            'sameAs' => self::SOCIAL_PROFILES,
        ]);
    }

    private static function logo(): ?string
    {
        try {
            return self::absolute(Vite::asset('resources/js/assets/images/logo/alliance logo.webp'));
        } catch (\Throwable) {
            return null; // No Vite manifest (e.g. tests without a build).
        }
    }

    private static function defaultImage(): ?string
    {
        $hero = PageContent::get('about_page')['hero_image'] ?? null;
        if ($hero) {
            return asset('storage/about/'.$hero);
        }

        return self::logo();
    }

    private static function absolute(?string $url): ?string
    {
        if (! self::filled($url)) {
            return null;
        }

        // Spaces (e.g. in the logo's file name) are not valid in a URL.
        $url = str_replace(' ', '%20', $url);

        return Str::startsWith($url, ['http://', 'https://']) ? $url : url($url);
    }

    /** Strips tags and collapses whitespace from rich or multi-line text. */
    private static function plain(?string $text): string
    {
        return trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags((string) $text), ENT_QUOTES | ENT_HTML5)));
    }

    private static function filled(?string $value): ?string
    {
        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
