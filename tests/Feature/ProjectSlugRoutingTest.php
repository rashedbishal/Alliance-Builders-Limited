<?php

namespace Tests\Feature;

use App\Models\Properties\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ProjectSlugRoutingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        DB::table('project_types')->insertOrIgnore([['id' => 2, 'name' => 'Ongoing'], ['id' => 4, 'name' => 'Hotels & Resorts']]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function make(string $name, int $typeId): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => $name,
            'address' => 'Cox\'s Bazar',
            'project_id' => '#'.random_int(1000, 9999),
            'project_type_id' => $typeId,
            'location_id' => 1,
        ])->save();

        return $project;
    }

    public function test_hotel_with_punctuation_in_its_name_opens_at_its_slug(): void
    {
        $hotel = $this->make('Sea Pearl Resort & Spa', 4);

        $this->assertSame('sea-pearl-resort-spa', $hotel->slug);
        $this->get('/hotels-resorts/'.$hotel->slug)->assertOk();
    }

    public function test_property_with_punctuation_in_its_name_opens_at_its_slug(): void
    {
        $project = $this->make("Mr. Rahman's Tower (Phase 2)", 2);

        $this->get('/'.$project->slug)->assertOk();
    }

    public function test_renaming_a_hotel_moves_it_to_the_new_slug(): void
    {
        $hotel = $this->make('Old Name', 4);
        $hotel->update(['name' => 'New Name & Co.']);

        $this->get('/hotels-resorts/'.$hotel->fresh()->slug)->assertOk();
    }

    public function test_plain_names_still_resolve(): void
    {
        $project = $this->make('Hamid Villa', 2);

        $this->get('/hamid-villa')->assertOk();
    }

    public function test_unknown_slug_is_a_404(): void
    {
        $this->get('/hotels-resorts/nope')->assertNotFound();
    }
}
