<?php

namespace Tests\Feature;

use App\Models\Config\LegalPage;
use App\Models\Config\PageContent;
use App\Models\Properties\Project;
use App\Models\User;
use App\Services\Seo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        DB::table('project_types')->insertOrIgnore([
            ['id' => 1, 'name' => 'Handover'],
            ['id' => 4, 'name' => 'Hotel & Resorts'],
        ]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function project(string $name, int $typeId, ?string $description = null): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => $name,
            'project_id' => strtoupper(str_replace(' ', '-', $name)),
            'project_type_id' => $typeId,
            'location_id' => 1,
            'description' => $description,
        ])->save();

        return $project;
    }

    public function test_home_page_html_contains_title_description_and_canonical_without_javascript(): void
    {
        $html = $this->get('/')->assertOk()->getContent();

        $this->assertStringContainsString('<html lang="en">', $html);
        $this->assertStringContainsString('<title inertia>'.e(Seo::PAGES['home']['title']).' | Alliance Builders Limited</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="'.e(Seo::PAGES['home']['description']).'" inertia="description">', $html);
        $this->assertStringContainsString('<link rel="canonical" href="'.url('/').'" inertia="canonical">', $html);
        $this->assertStringContainsString('content="'.Seo::INDEX.'"', $html);
        $this->assertStringContainsString('property="og:title"', $html);
    }

    public function test_cms_text_overrides_the_default_and_blank_falls_back(): void
    {
        PageContent::create(['key' => 'seo', 'content' => [
            'about' => ['title' => 'Who We Are', 'description' => ''],
        ]]);

        $this->get('/about')->assertInertia(fn (Assert $page) => $page
            ->where('seo.full_title', 'Who We Are | Alliance Builders Limited')
            ->where('seo.description', Seo::PAGES['about']['description'])
        );
    }

    public function test_each_property_tab_gets_its_own_title(): void
    {
        $this->get('/upcoming')->assertInertia(fn (Assert $page) => $page
            ->where('seo.title', Seo::PAGES['upcoming']['title'])
            ->where('seo.canonical', url('/upcoming'))
        );
    }

    public function test_property_page_uses_the_project_description_and_hotels_point_to_the_hotel_url(): void
    {
        $this->project('Alliance Tower', 1, '<p>Twelve-storey   apartments</p>');
        $hotel = $this->project('Sea Pearl', 4, 'A hotel.');

        $this->get('/alliance-tower')->assertInertia(fn (Assert $page) => $page
            ->where('seo.title', 'Alliance Tower, Dhaka')
            ->where('seo.description', 'Twelve-storey apartments')
            ->where('seo.canonical', url('/alliance-tower'))
        );

        $this->get('/hotels-resorts/sea-pearl')->assertInertia(fn (Assert $page) => $page
            ->where('seo.canonical', route('hotel-details', $hotel->slug))
        );
    }

    public function test_legal_page_uses_its_own_title(): void
    {
        LegalPage::updateOrCreate(['slug' => 'privacy-policy'], ['title' => 'Privacy Policy', 'content' => '<p>We respect your privacy.</p>']);

        $this->get('/privacy-policy')->assertInertia(fn (Assert $page) => $page
            ->where('seo.title', 'Privacy Policy')
            ->where('seo.description', 'We respect your privacy.')
        );
    }

    public function test_pages_without_their_own_seo_are_noindex(): void
    {
        $this->get('/login')->assertInertia(fn (Assert $page) => $page->where('seo.robots', Seo::NOINDEX));
        $this->get('/directors')->assertInertia(fn (Assert $page) => $page->where('seo.robots', Seo::NOINDEX));
        $this->get('/no-such-page-anywhere')->assertNotFound();
    }

    public function test_sitemap_lists_static_pages_and_projects_at_their_canonical_urls(): void
    {
        $this->project('Alliance Tower', 1);
        $this->project('Sea Pearl', 4);

        $response = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $xml = simplexml_load_string($response->getContent());
        $locs = collect($xml->xpath('//*[local-name()="loc"]'))->map(fn ($loc) => (string) $loc)->all();

        $this->assertContains(url('/'), $locs);
        $this->assertContains(url('/career'), $locs);
        $this->assertContains(url('/alliance-tower'), $locs);
        $this->assertContains(url('/hotels-resorts/sea-pearl'), $locs);
        $this->assertNotContains(url('/sea-pearl'), $locs);
        $this->assertNotContains(url('/directors'), $locs);
    }

    public function test_robots_txt_blocks_the_cms_and_points_to_the_sitemap(): void
    {
        $robots = file_get_contents(public_path('robots.txt'));

        $this->assertStringContainsString("Disallow: /dashboard\n", $robots);
        $this->assertStringContainsString("Disallow: /cms/\n", $robots);
        $this->assertStringContainsString("Disallow: /login\n", $robots);
        $this->assertStringContainsString('Sitemap: https://alliancebuildersltd.org/sitemap.xml', $robots);
        $this->assertStringNotContainsString('Disallow: /properties', $robots);
    }

    public function test_admin_can_save_seo_text_and_over_long_titles_are_rejected(): void
    {
        $admin = User::factory()->create();

        $this->actingAs($admin)
            ->post(route('page-content-update', ['key' => 'seo']), ['contact' => ['title' => '  Call Us  ', 'description' => '']])
            ->assertSessionHasNoErrors();

        $saved = PageContent::get('seo');
        $this->assertSame('Call Us', $saved['contact']['title']);
        $this->assertSame('', $saved['home']['title']);

        $this->actingAs($admin)
            ->post(route('page-content-update', ['key' => 'seo']), ['contact' => ['title' => str_repeat('a', Seo::TITLE_MAX + 1)]])
            ->assertSessionHasErrors('contact.title');
    }

    /** Decodes the JSON-LD script tag from a page's server HTML. */
    private function jsonLd(string $url): ?array
    {
        $html = $this->get($url)->assertOk()->getContent();

        if (! preg_match('#<script type="application/ld\+json" inertia="schema">(.*?)</script>#s', $html, $m)) {
            return null;
        }

        return json_decode($m[1], true, flags: JSON_THROW_ON_ERROR);
    }

    public function test_every_indexable_page_describes_the_company(): void
    {
        $graph = $this->jsonLd('/about')['@graph'];

        $this->assertSame('HomeAndConstructionBusiness', $graph[0]['@type']);
        $this->assertSame(Seo::SITE_NAME, $graph[0]['name']);
        $this->assertSame('Dhaka', $graph[0]['address']['addressLocality']);
    }

    public function test_property_page_has_place_and_breadcrumb_schema_and_hotels_are_hotels(): void
    {
        $this->project('Alliance Tower', 1, 'Apartments.');
        $this->project('Sea Pearl', 4, 'A hotel.');

        $graph = collect($this->jsonLd('/alliance-tower')['@graph'])->keyBy('@type');
        $this->assertSame('Alliance Tower', $graph['Place']['name']);
        $this->assertSame(url('/alliance-tower'), $graph['Place']['url']);
        $this->assertSame(
            ['Home', 'Properties', 'Alliance Tower'],
            array_column($graph['BreadcrumbList']['itemListElement'], 'name'),
        );

        $hotel = collect($this->jsonLd('/hotels-resorts/sea-pearl')['@graph'])->keyBy('@type');
        $this->assertSame('Sea Pearl', $hotel['Hotel']['name']);
    }

    public function test_schema_text_cannot_close_the_script_tag(): void
    {
        $this->project('Alliance Tower', 1, 'Nice </script><script>alert(1)</script> flats');

        $html = $this->get('/alliance-tower')->getContent();

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertNotNull($this->jsonLd('/alliance-tower'));
    }

    public function test_noindex_pages_have_no_schema(): void
    {
        $this->assertNull($this->jsonLd('/login'));
    }
}
