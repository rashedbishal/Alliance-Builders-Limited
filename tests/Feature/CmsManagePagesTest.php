<?php

namespace Tests\Feature;

use App\Models\Config\Facility;
use App\Models\Config\Tag;
use App\Models\Properties\Project;
use App\Models\Releases\MediaCoverage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CmsManagePagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        DB::table('project_types')->insertOrIgnore([
            ['id' => 1, 'name' => 'Handover'],
            ['id' => 2, 'name' => 'Ongoing'],
            ['id' => 3, 'name' => 'Upcoming'],
            ['id' => 4, 'name' => 'Hotel & Resorts'],
        ]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);

        $this->actingAs(User::factory()->create());
    }

    private function makeProject(string $name, string $code, int $typeId = 2, ?string $createdAt = null): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => $name,
            'address' => 'Mirpur',
            'project_id' => $code,
            'project_type_id' => $typeId,
            'location_id' => 1,
        ]);
        if ($createdAt) {
            $project->created_at = $createdAt;
        }
        $project->save();

        return $project;
    }

    private function makeMedia(string $title): MediaCoverage
    {
        $media = new MediaCoverage;
        $media->forceFill([
            'media_title' => $title,
            'media_type' => 'newspaper',
            'news_hyperlink' => 'https://example.com/'.str($title)->slug(),
        ])->save();

        return $media;
    }

    // ── Old URLs ──────────────────────────────────────────────

    public function test_old_update_and_remove_urls_redirect_to_the_manage_pages(): void
    {
        $this->get('/property/update')->assertRedirect(route('property-manage'));
        $this->get('/property/remove')->assertRedirect(route('property-manage'));
        $this->get('/media/edit')->assertRedirect(route('media-manage'));
        $this->get('/media/remove')->assertRedirect(route('media-manage'));
        $this->get('/facility/update')->assertRedirect(route('facility-manage'));
        $this->get('/facility/delete')->assertRedirect(route('facility-manage'));
        $this->get('/tag/update')->assertRedirect(route('tag-manage'));
        $this->get('/tag/delete')->assertRedirect(route('tag-manage'));
    }

    public function test_manage_pages_require_login(): void
    {
        auth()->logout();

        foreach (['/cms/properties', '/cms/media', '/cms/facilities', '/cms/tags'] as $url) {
            $this->get($url)->assertRedirect(route('login'));
        }
    }

    // ── Properties ────────────────────────────────────────────

    public function test_properties_are_listed_newest_first_ten_per_page(): void
    {
        foreach (range(1, 12) as $i) {
            $this->makeProject("Project {$i}", "#P{$i}", createdAt: now()->subDays(20 - $i)->toDateTimeString());
        }
        DB::table('project_images')->insert([
            ['image' => 'a.webp', 'project_id' => '#P12'],
            ['image' => 'b.webp', 'project_id' => '#P12'],
        ]);

        $this->get('/cms/properties')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('cms/property/Manage', false)
                ->has('projects.data', 10)
                ->where('projects.total', 12)
                ->where('projects.last_page', 2)
                ->where('projects.data.0.name', 'Project 12')
                ->where('projects.data.0.project_images_count', 2)
                ->where('projects.data.0.project_type.name', 'Ongoing')
                ->where('projects.data.0.location.name', 'Dhaka')
                ->where('filters.edit', null)
                ->has('types', 4));

        $this->get('/cms/properties?page=2')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('projects.data', 2)
                ->where('projects.data.1.name', 'Project 1'));
    }

    public function test_properties_can_be_searched_and_filtered_by_type(): void
    {
        $this->makeProject('Hamid Villa', '#H1', 1);
        $this->makeProject('Rose Garden', '#R7', 2);
        $this->makeProject('Sea Pearl Resort', '#S3', 4);

        $this->get('/cms/properties?search=rose')
            ->assertInertia(fn (Assert $page) => $page
                ->has('projects.data', 1)
                ->where('projects.data.0.name', 'Rose Garden')
                ->where('filters.search', 'rose'));

        $this->get('/cms/properties?search=%23S3')
            ->assertInertia(fn (Assert $page) => $page
                ->has('projects.data', 1)
                ->where('projects.data.0.name', 'Sea Pearl Resort'));

        $this->get('/cms/properties?type=1')
            ->assertInertia(fn (Assert $page) => $page
                ->has('projects.data', 1)
                ->where('projects.data.0.name', 'Hamid Villa')
                ->where('filters.type', 1));
    }

    public function test_a_page_past_the_end_redirects_to_the_last_page(): void
    {
        foreach (range(1, 11) as $i) {
            $this->makeProject("Project {$i}", "#P{$i}");
        }

        $this->get('/cms/properties?page=3&search=Project')
            ->assertRedirect('/cms/properties?search=Project&page=2');
    }

    public function test_edit_query_opens_the_property_form(): void
    {
        $project = $this->makeProject('Hamid Villa', '#H1');

        $this->get("/cms/properties?edit={$project->id}")
            ->assertInertia(fn (Assert $page) => $page->where('filters.edit', $project->id));

        $this->getJson(route('property-data', $project->id))->assertOk()
            ->assertJsonPath('name', 'Hamid Villa');
    }

    public function test_property_can_still_be_deleted_from_the_list(): void
    {
        $project = $this->makeProject('Hamid Villa', '#H1');

        $this->from('/cms/properties?search=hamid')
            ->post(route('destroy-property'), ['project_db_id' => $project->id])
            ->assertRedirect('/cms/properties?search=hamid')
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('projects', ['id' => $project->id]);
    }

    // ── Media ─────────────────────────────────────────────────

    public function test_media_is_listed_searchable_and_editable(): void
    {
        foreach (range(1, 11) as $i) {
            $this->makeMedia("Story {$i}");
        }
        $target = $this->makeMedia('Prothom Alo feature');
        $total = MediaCoverage::count(); // migrations seed some entries too

        $this->get('/cms/media')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('cms/media/Manage', false)
                ->has('mediaItems.data', 10)
                ->where('mediaItems.total', $total)
                ->where('mediaItems.data.0.media_title', 'Prothom Alo feature')
                ->where('editing', null));

        $this->get('/cms/media?search=prothom')
            ->assertInertia(fn (Assert $page) => $page
                ->has('mediaItems.data', 1)
                ->where('mediaItems.data.0.media_title', 'Prothom Alo feature'));

        $this->get("/cms/media?edit={$target->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.edit', $target->id)
                ->where('editing.id', $target->id)
                ->where('editing.media_title', 'Prothom Alo feature'));
    }

    public function test_media_update_returns_to_the_open_form(): void
    {
        $media = $this->makeMedia('Old title');
        $editUrl = "/cms/media?edit={$media->id}";

        $this->from($editUrl)->post(route('update-media'), [
            'media_id' => $media->id,
            'media_title' => 'New title',
            'media_type' => 'newspaper',
            'news_hyperlink' => 'https://example.com/new',
        ])->assertRedirect($editUrl);

        $this->assertSame('New title', $media->fresh()->media_title);
    }

    // ── Facilities ────────────────────────────────────────────

    public function test_facilities_are_listed_with_usage_count(): void
    {
        $project = $this->makeProject('Hamid Villa', '#H1');
        $lift = Facility::create(['name' => 'Lift']);
        Facility::create(['name' => 'Gym']);
        DB::table('facilitable')->insert([
            'facility_id' => $lift->id,
            'facilitable_id' => $project->project_id,
            'facilitable_type' => Project::class,
        ]);

        $this->get('/cms/facilities')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('cms/facility/Manage', false)
                ->has('facilities.data', 2)
                ->where('facilities.data.0.name', 'Gym')
                ->where('facilities.data.0.projects_count', 0)
                ->where('facilities.data.1.name', 'Lift')
                ->where('facilities.data.1.projects_count', 1));

        $this->get("/cms/facilities?edit={$lift->id}&search=li")
            ->assertInertia(fn (Assert $page) => $page
                ->has('facilities.data', 1)
                ->where('editing.name', 'Lift'));
    }

    public function test_facility_update_and_delete_return_to_the_manage_page(): void
    {
        $facility = Facility::create(['name' => 'Lift']);
        $editUrl = "/cms/facilities?edit={$facility->id}";

        $this->from($editUrl)
            ->post(route('facility-update-store'), ['id' => $facility->id, 'name' => 'Elevator'])
            ->assertRedirect($editUrl)
            ->assertSessionHas('success');
        $this->assertSame('Elevator', $facility->fresh()->name);

        $this->from('/cms/facilities?page=1')
            ->post(route('facility-destroy'), ['id' => $facility->id])
            ->assertRedirect('/cms/facilities?page=1')
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('facilities', ['id' => $facility->id]);
    }

    // ── Tags ──────────────────────────────────────────────────

    public function test_tags_are_listed_and_searchable_by_description(): void
    {
        Tag::create(['name' => 'Lake View', 'description' => 'Faces the lake']);
        Tag::create(['name' => 'Corner Plot', 'description' => 'Two open sides']);

        $this->get('/cms/tags')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('cms/tag/Manage', false)
                ->has('tags.data', 2)
                ->where('tags.data.0.name', 'Corner Plot')
                ->where('tags.data.0.projects_count', 0));

        $this->get('/cms/tags?search=lake')
            ->assertInertia(fn (Assert $page) => $page
                ->has('tags.data', 1)
                ->where('tags.data.0.name', 'Lake View'));
    }

    public function test_tag_update_and_delete_return_to_the_manage_page(): void
    {
        $tag = Tag::create(['name' => 'Lake View']);
        $editUrl = "/cms/tags?edit={$tag->id}";

        $this->from($editUrl)
            ->post(route('tag-update-store'), ['id' => $tag->id, 'name' => 'Lakeside', 'description' => 'By the lake'])
            ->assertRedirect($editUrl)
            ->assertSessionHas('success');
        $this->assertSame('Lakeside', $tag->fresh()->name);

        $this->get($editUrl)
            ->assertInertia(fn (Assert $page) => $page
                ->where('editing.name', 'Lakeside')
                ->where('editing.description', 'By the lake'));

        $this->from('/cms/tags')
            ->post(route('tag-destroy'), ['id' => $tag->id])
            ->assertRedirect('/cms/tags')
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('tags', ['id' => $tag->id]);
    }

    public function test_editing_a_missing_item_returns_null(): void
    {
        $this->get('/cms/tags?edit=999')
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.edit', 999)
                ->where('editing', null));
    }
}
