<?php

namespace Tests\Feature;

use App\Models\Config\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomeHeroHeadlineTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $overrides = []): array
    {
        $item = ['title' => 'Title', 'description' => 'Description'];

        return array_merge([
            'heading' => 'About',
            'intro' => 'Intro',
            'services' => array_fill(0, 4, $item),
            'why_heading' => 'Why us',
            'why_text' => 'Because.',
            'features' => array_fill(0, 4, $item + ['stat' => '10+']),
            'cta_heading' => 'Talk to us',
            'cta_text' => 'Get in touch.',
        ], $overrides);
    }

    private function save(array $overrides = [])
    {
        return $this->actingAs(User::factory()->create())
            ->post(route('page-content-update', ['key' => 'home_about']), $this->payload($overrides));
    }

    public function test_headline_is_saved_and_sent_to_the_home_page(): void
    {
        $this->save(['hero_headline' => '  Build Your Future With Us  '])->assertSessionHasNoErrors();

        $this->assertSame('Build Your Future With Us', PageContent::get('home_about')['hero_headline']);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('homeAbout.hero_headline', 'Build Your Future With Us')
        );
    }

    public function test_empty_headline_is_stored_empty_so_the_default_is_used(): void
    {
        $this->save(['hero_headline' => ''])->assertSessionHasNoErrors();

        $this->assertSame('', PageContent::get('home_about')['hero_headline']);
    }

    public function test_headline_longer_than_120_characters_is_rejected(): void
    {
        $this->save(['hero_headline' => str_repeat('a', 121)])->assertSessionHasErrors('hero_headline');
    }
}
