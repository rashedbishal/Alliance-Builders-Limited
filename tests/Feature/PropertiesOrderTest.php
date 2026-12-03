<?php

namespace Tests\Feature;

use App\Models\Properties\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PropertiesOrderTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        DB::table('project_types')->insertOrIgnore([
            ['id' => 1, 'name' => 'Handover'],
            ['id' => 2, 'name' => 'Ongoing'],
            ['id' => 3, 'name' => 'Upcoming'],
            ['id' => 4, 'name' => 'Hotel & Resorts'],
        ]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function project(string $name, int $typeId, string $createdAt): void
    {
        $project = new Project;
        $project->forceFill([
            'name' => $name,
            'project_id' => strtoupper($name),
            'project_type_id' => $typeId,
            'location_id' => 1,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ])->save();
    }

    public function test_projects_are_grouped_upcoming_ongoing_handover_newest_first(): void
    {
        // Inserted in a deliberately scrambled order.
        $this->project('Handover Old', 1, '2026-01-01 10:00:00');
        $this->project('Upcoming Old', 3, '2026-02-01 10:00:00');
        $this->project('Ongoing New', 2, '2026-06-01 10:00:00');
        $this->project('Handover New', 1, '2026-07-01 10:00:00');
        $this->project('Hotel', 4, '2026-08-01 10:00:00');
        $this->project('Upcoming New', 3, '2026-05-01 10:00:00');
        $this->project('Ongoing Old', 2, '2026-03-01 10:00:00');

        $expected = [
            'Upcoming New', 'Upcoming Old',
            'Ongoing New', 'Ongoing Old',
            'Handover New', 'Handover Old',
            'Hotel',
        ];

        foreach (['/properties', '/upcoming', '/ongoing', '/handover'] as $url) {
            $this->get($url)->assertInertia(fn (Assert $page) => $page
                ->component('Properties')
                ->where('projects', fn ($projects) => collect($projects)->pluck('name')->all() === $expected)
            );
        }
    }
}
