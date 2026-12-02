<?php

namespace Tests\Feature;

use App\Models\Config\PageContent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AboutPageImagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'hero_title' => 'About Us',
            'hero_subtitle' => 'Building trust.',
            'hero_credentials' => '',
            'story_heading' => 'Our Story',
            'story_paragraphs' => ['First paragraph.', 'Second paragraph.'],
            'years_value' => '13+',
            'years_label' => 'Years',
            'values_heading' => 'Our Values',
            'values_intro' => 'What we stand for.',
            'values' => [
                ['title' => 'Quality', 'description' => 'Always.'],
                ['title' => 'Trust', 'description' => 'Always.'],
                ['title' => 'Care', 'description' => 'Always.'],
            ],
            'md_title' => 'Managing Director',
            'md_name' => '',
            'md_summary' => 'Leads the company.',
            'cta_heading' => 'Talk to us',
            'cta_text' => 'Get in touch.',
        ], $overrides);
    }

    private function save(array $overrides = [])
    {
        return $this->actingAs(User::factory()->create())
            ->post(route('page-content-update', ['key' => 'about_page']), $this->payload($overrides));
    }

    public function test_hero_and_story_images_can_be_uploaded(): void
    {
        $this->save([
            'hero_image_file' => UploadedFile::fake()->image('hero.jpg', 1920, 1080),
            'story_image_file' => UploadedFile::fake()->image('story.jpg', 800, 1000),
        ])->assertSessionHasNoErrors();

        $content = PageContent::get('about_page');
        $this->assertStringStartsWith('hero-', $content['hero_image']);
        $this->assertStringStartsWith('story-', $content['story_image']);
        Storage::disk('public')->assertExists('about/'.$content['hero_image']);
        Storage::disk('public')->assertExists('about/'.$content['story_image']);
    }

    public function test_saving_text_only_keeps_existing_images(): void
    {
        $this->save([
            'hero_image_file' => UploadedFile::fake()->image('hero.jpg'),
            'story_image_file' => UploadedFile::fake()->image('story.jpg'),
            'md_image_file' => UploadedFile::fake()->image('md.jpg'),
        ]);
        $before = PageContent::get('about_page');

        $this->save(['hero_title' => 'New headline'])->assertSessionHasNoErrors();

        $after = PageContent::get('about_page');
        $this->assertSame('New headline', $after['hero_title']);
        foreach (['hero_image', 'story_image', 'md_image'] as $field) {
            $this->assertSame($before[$field], $after[$field]);
        }
    }

    public function test_replacing_an_image_deletes_the_previous_file(): void
    {
        PageContent::updateOrCreate(['key' => 'about_page'], ['content' => $this->payload(['hero_image' => 'hero-old.jpg'])]);
        Storage::disk('public')->put('about/hero-old.jpg', 'old');

        $this->save(['hero_image_file' => UploadedFile::fake()->image('hero.jpg')])->assertSessionHasNoErrors();

        Storage::disk('public')->assertMissing('about/hero-old.jpg');
        $this->assertNotSame('hero-old.jpg', PageContent::get('about_page')['hero_image']);
    }

    public function test_non_image_upload_is_rejected(): void
    {
        $this->save(['hero_image_file' => UploadedFile::fake()->create('hero.pdf', 10, 'application/pdf')])
            ->assertSessionHasErrors('hero_image_file');
    }

    public function test_md_message_page_uses_cms_content_and_photo(): void
    {
        $this->save([
            'md_name' => 'Jane Doe',
            'md_title' => 'Chairman',
            'md_message_heading' => 'A Note From Our Chairman',
            'md_message_greeting' => 'Dear Friends,',
            'md_message_body' => "First paragraph.\n\nSecond paragraph.",
            'md_message_signoff' => 'Warm regards,',
            'md_image_file' => UploadedFile::fake()->image('md.jpg'),
        ])->assertSessionHasNoErrors();

        $image = PageContent::get('about_page')['md_image'];

        $this->get(route('managingDirector'))->assertInertia(fn (Assert $page) => $page
            ->component('ManagingDirector')
            ->where('mdName', 'Jane Doe')
            ->where('md.title', 'Chairman')
            ->where('md.heading', 'A Note From Our Chairman')
            ->where('md.greeting', 'Dear Friends,')
            ->where('md.body', "First paragraph.\n\nSecond paragraph.")
            ->where('md.signoff', 'Warm regards,')
            ->where('md.image_url', asset('storage/about/'.$image))
        );
    }

    public function test_md_message_page_falls_back_when_nothing_is_set(): void
    {
        $this->save()->assertSessionHasNoErrors();

        $this->get(route('managingDirector'))->assertInertia(fn (Assert $page) => $page
            ->where('md.heading', '')
            ->where('md.body', '')
            ->where('md.image_url', null)
        );
    }

    public function test_about_page_receives_image_urls(): void
    {
        PageContent::updateOrCreate(['key' => 'about_page'], ['content' => $this->payload([
            'hero_image' => 'hero-1.jpg',
            'story_image' => null,
        ])]);

        $this->get(route('about'))->assertInertia(fn (Assert $page) => $page
            ->component('About')
            ->where('content.hero_image_url', asset('storage/about/hero-1.jpg'))
            ->where('content.story_image_url', null)
        );
    }
}
