<?php

namespace Tests\Feature;

use App\Models\Config\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SearchStatsTest extends TestCase
{
    use RefreshDatabase;

    private function stats(string $prefix): array
    {
        return array_map(fn ($i) => ['value' => "$prefix$i+", 'label' => "$prefix label $i"], [1, 2, 3, 4]);
    }

    public function test_search_stats_can_be_edited_and_reach_the_home_page(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('page-content-update', ['key' => 'company_stats']), [
                'stats' => $this->stats('a'),
                'search_stats' => $this->stats('s'),
                'group_stats' => $this->stats('g'),
            ])->assertSessionHasNoErrors();

        $this->assertSame('s1+', PageContent::get('company_stats')['search_stats'][0]['value']);

        $this->get('/')->assertInertia(fn ($page) => $page
            ->where('companyStats.search_stats.2.label', 's label 3'));
    }

    public function test_search_stats_are_required(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('page-content-update', ['key' => 'company_stats']), [
                'stats' => $this->stats('a'),
                'group_stats' => $this->stats('g'),
            ])->assertSessionHasErrors('search_stats');
    }
}
