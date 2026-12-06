<?php

namespace Tests\Feature;

use App\Models\Properties\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Construction start / handover dates are free text ("2027", "Mar 2027", "06 Mar 2027"),
 * and Hotel & Resort projects use rooms, a star rating and free-text floors instead
 * of apartment unit details.
 */
class ProjectDatesAndHotelFieldsTest extends TestCase
{
    use RefreshDatabase;

    private const HANDOVER = 1;

    private const ONGOING = 2;

    private const HOTEL = 4;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        DB::table('project_types')->insertOrIgnore([
            ['id' => self::HANDOVER, 'name' => 'Handover Project'],
            ['id' => self::ONGOING, 'name' => 'Ongoing Project'],
            ['id' => 3, 'name' => 'Upcoming Project'],
            ['id' => self::HOTEL, 'name' => 'Hotels & Resorts'],
        ]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function makeProject(int $typeId, array $details = []): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => 'Sea Pearl',
            'address' => 'Kolatoli',
            'project_id' => '#900',
            'project_type_id' => $typeId,
            'location_id' => 1,
        ])->save();

        DB::table('details')->insert($details + ['detailable_id' => '#900', 'detailable_type' => Project::class]);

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

    public function test_dates_accept_a_year_a_month_or_a_full_date_as_typed(): void
    {
        $project = $this->makeProject(self::ONGOING);

        $this->update($project, ['construction_start_date' => '2025', 'handover_date' => 'Mar 2027'])
            ->assertSessionHasNoErrors();
        $project->refresh();
        $this->assertSame('2025', $project->construction_start_date);
        $this->assertSame('Mar 2027', $project->handover_date);

        $this->update($project, ['construction_start_date' => '06 Jan 2025', 'handover_date' => 'Late 2027'])
            ->assertSessionHasNoErrors();
        $this->assertSame('Late 2027', $project->refresh()->handover_date);

        // A bare number, as a JSON client would send a year.
        $this->update($project, ['handover_date' => 2028])->assertSessionHasNoErrors();
        $this->assertSame('2028', $project->refresh()->handover_date);
    }

    public function test_dates_can_be_added_cleared_and_are_length_limited(): void
    {
        $this->actingAs(User::factory()->create())->post(route('save-property'), [
            'name' => 'Rose Garden',
            'project_id' => '#300',
            'project_type_id' => self::ONGOING,
            'location_id' => 1,
            'construction_start_date' => 'Jun 2026',
            'handover_date' => '2029',
        ])->assertSessionHasNoErrors();

        $project = Project::where('project_id', '#300')->firstOrFail();
        $this->assertSame('Jun 2026', $project->construction_start_date);
        $this->assertSame('2029', $project->handover_date);

        $this->update($project, ['construction_start_date' => '', 'handover_date' => ''])->assertSessionHasNoErrors();
        $this->assertNull($project->refresh()->handover_date);

        $this->update($project, ['handover_date' => str_repeat('a', 51)])->assertSessionHasErrors('handover_date');
    }

    public function test_hotel_saves_rooms_star_rating_and_free_text_floors_and_clears_apartment_details(): void
    {
        $project = $this->makeProject(self::HOTEL, ['bedroom' => '3', 'bathroom' => '2', 'apartment_size' => '1200']);

        $this->update($project, [
            'floors' => '12 floors + 2 basements',
            'size' => '1.5 acres',
            'rooms' => '264',
            'star_rating' => '5',
            'apartment_direction' => 'South',
            'parking' => '80 cars',
            'bedroom' => '4',
        ])->assertSessionHasNoErrors();

        $project->refresh();
        $this->assertSame('12 floors + 2 basements', $project->floors);
        $this->assertSame('1.5 acres', $project->size);
        $this->assertSame('264', $project->details->rooms);
        $this->assertSame(5, (int) $project->details->star_rating);
        $this->assertSame('South', $project->details->apartment_direction);
        $this->assertSame('80 cars', $project->details->parking);
        $this->assertNull($project->details->bedroom);
        $this->assertNull($project->details->bathroom);
        $this->assertNull($project->details->apartment_size);
    }

    public function test_adding_a_hotel_stores_hotel_fields(): void
    {
        $this->actingAs(User::factory()->create())->post(route('save-property'), [
            'name' => 'Hotel Jana',
            'project_id' => '#400',
            'project_type_id' => self::HOTEL,
            'location_id' => 1,
            'floors' => 'G+11',
            'rooms' => '120',
            'star_rating' => '4',
            'kitchen' => '1',
        ])->assertSessionHasNoErrors();

        $details = Project::where('project_id', '#400')->firstOrFail()->details;
        $this->assertSame('120', $details->rooms);
        $this->assertSame(4, (int) $details->star_rating);
        $this->assertNull($details->kitchen);
    }

    public function test_star_rating_must_be_one_to_five_and_can_be_left_empty(): void
    {
        $project = $this->makeProject(self::HOTEL);

        $this->update($project, ['star_rating' => '6'])->assertSessionHasErrors('star_rating');
        $this->update($project, ['star_rating' => '0'])->assertSessionHasErrors('star_rating');

        $this->update($project, ['star_rating' => ''])->assertSessionHasNoErrors();
        $this->assertNull($project->refresh()->details->star_rating);
    }

    public function test_non_hotel_keeps_g_plus_floors_and_clears_hotel_fields(): void
    {
        $project = $this->makeProject(self::ONGOING, ['rooms' => '50', 'star_rating' => 3]);

        $this->update($project, ['floors' => '12 floors'])->assertSessionHasErrors('floors');

        $this->update($project, ['floors' => 'G+12', 'rooms' => '60', 'star_rating' => '4', 'bedroom' => '3'])
            ->assertSessionHasNoErrors();

        $project->refresh();
        $this->assertSame('G+12', $project->floors);
        $this->assertSame('3', $project->details->bedroom);
        $this->assertNull($project->details->rooms);
        $this->assertNull($project->details->star_rating);
    }

    public function test_switching_a_hotel_back_to_an_apartment_project_clears_hotel_fields(): void
    {
        $project = $this->makeProject(self::HOTEL, ['rooms' => '264', 'star_rating' => 5]);

        $this->update($project, ['project_type_id' => self::HANDOVER, 'floors' => 'G+11', 'bedroom' => '3'])
            ->assertSessionHasNoErrors();

        $details = $project->refresh()->details;
        $this->assertNull($details->rooms);
        $this->assertNull($details->star_rating);
        $this->assertSame('3', $details->bedroom);
    }

    public function test_property_page_receives_the_project_type_for_the_ready_badge(): void
    {
        $project = $this->makeProject(self::HANDOVER);

        $this->get('/'.$project->slug)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PropertyDetails')
                ->where('projectDetails.project_type.name', 'Handover Project'));
    }

    public function test_date_migration_converts_stored_dates_to_month_and_year_and_back(): void
    {
        $migration = require database_path('migrations/2026_12_07_120000_make_project_dates_free_text.php');
        $project = $this->makeProject(self::ONGOING);

        // Back to date columns: readable text becomes a date, anything else is cleared.
        $project->forceFill(['construction_start_date' => 'Mar 2024', 'handover_date' => 'Late 2027'])->save();
        $migration->down();
        $row = DB::table('projects')->where('id', $project->id)->first();
        $this->assertStringStartsWith('2024-03-01', (string) $row->construction_start_date);
        $this->assertNull($row->handover_date);

        // Forward again: real dates become "Mar 2024", as the public pages showed them.
        DB::table('projects')->where('id', $project->id)->update(['handover_date' => '2024-06-02']);
        $migration->up();
        $row = DB::table('projects')->where('id', $project->id)->first();
        $this->assertSame('Mar 2024', $row->construction_start_date);
        $this->assertSame('Jun 2024', $row->handover_date);
    }
}
