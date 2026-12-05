<?php

namespace Tests\Feature;

use App\Models\Properties\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Apartment size, garage size, bedroom and bathroom are free-text fields in the
 * CMS property add/update forms (e.g. "1,175-1,250 sq ft", "2-3", "Studio").
 */
class PropertyDetailsFreeTextTest extends TestCase
{
    use RefreshDatabase;

    private const FREE_TEXT = [
        'size' => '5 Katha',
        'apartment_size' => '1,175 - 1,250 sq ft',
        'garage_size' => '120 sq ft (covered)',
        'bedroom' => '2-3',
        'bathroom' => 'Studio / 2',
    ];

    private const DETAIL_FIELDS = ['apartment_size', 'garage_size', 'bedroom', 'bathroom'];

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        DB::table('project_types')->insertOrIgnore(['id' => 2, 'name' => 'Ongoing']);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function makeProject(): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => 'Hamid Villa',
            'address' => 'Mirpur',
            'project_id' => '#201',
            'project_type_id' => 2,
            'location_id' => 1,
        ])->save();

        DB::table('details')->insert(['bedroom' => '3', 'detailable_id' => '#201', 'detailable_type' => Project::class]);

        return $project;
    }

    private function update(Project $project, array $overrides)
    {
        return $this->actingAs(User::factory()->create())->post(route('update-property'), array_merge([
            'project_id_db' => $project->id,
            'name' => $project->name,
            'address' => $project->address,
            'project_id' => $project->project_id,
            'project_type_id' => $project->project_type_id,
            'location_id' => 1,
        ], $overrides));
    }

    public function test_adding_a_property_accepts_free_text_details(): void
    {
        $this->actingAs(User::factory()->create())->post(route('save-property'), array_merge([
            'name' => 'Rose Garden',
            'address' => 'Uttara',
            'project_id' => '#300',
            'project_type_id' => 2,
            'location_id' => 1,
        ], self::FREE_TEXT))
            ->assertSessionHasNoErrors();

        $project = Project::where('project_id', '#300')->firstOrFail();
        $this->assertSame('5 Katha', $project->size);
        foreach (self::DETAIL_FIELDS as $field) {
            $this->assertSame(self::FREE_TEXT[$field], $project->details->{$field});
        }
    }

    public function test_updating_a_property_accepts_free_text_details(): void
    {
        $project = $this->makeProject();

        $this->update($project, self::FREE_TEXT)
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $project->refresh();
        $this->assertSame('5 Katha', $project->size);
        foreach (self::DETAIL_FIELDS as $field) {
            $this->assertSame(self::FREE_TEXT[$field], $project->details->{$field});
        }
    }

    public function test_plain_numbers_still_work_including_values_outside_the_old_ranges(): void
    {
        $project = $this->makeProject();

        // Integers (as a JSON client would send) and values the old integer rules rejected.
        $this->update($project, ['size' => 12000, 'apartment_size' => 60, 'garage_size' => '80', 'bedroom' => 12, 'bathroom' => '0'])
            ->assertSessionHasNoErrors();

        $details = $project->refresh()->details;
        $this->assertSame('12000', $project->size);
        $this->assertSame('60', $details->apartment_size);
        $this->assertSame('80', $details->garage_size);
        $this->assertSame('12', $details->bedroom);
        $this->assertSame('0', $details->bathroom);
    }

    public function test_fields_can_be_cleared(): void
    {
        $project = $this->makeProject();

        $this->update($project, ['apartment_size' => '', 'garage_size' => '', 'bedroom' => '', 'bathroom' => ''])
            ->assertSessionHasNoErrors();

        $this->assertNull($project->refresh()->details->bedroom);
    }

    public function test_description_allows_up_to_500_characters(): void
    {
        $project = $this->makeProject();

        $this->update($project, ['description' => str_repeat('a', 500)])
            ->assertSessionHasNoErrors();
        $this->assertSame(500, strlen($project->refresh()->description));

        $this->update($project, ['description' => str_repeat('b', 501)])
            ->assertSessionHasErrors('description');
        $this->assertSame(str_repeat('a', 500), $project->refresh()->description);
    }

    public function test_overlong_or_non_text_values_are_rejected(): void
    {
        $project = $this->makeProject();

        $this->update($project, [
            'size' => str_repeat('a', 101),
            'apartment_size' => str_repeat('a', 101),
            'bedroom' => ['3'],
        ])->assertSessionHasErrors(['size', 'apartment_size', 'bedroom']);

        $this->assertSame('3', $project->refresh()->details->bedroom);
    }
}
