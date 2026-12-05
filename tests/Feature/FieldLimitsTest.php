<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\FieldLimits;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * The CMS and public forms enforce the limits in App\Services\FieldLimits on the
 * server, and the same numbers reach the front end as the `fieldLimits` prop.
 */
class FieldLimitsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        DB::table('project_types')->insertOrIgnore(['id' => 2, 'name' => 'Ongoing']);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    private function text(string $key, int $extra = 0): string
    {
        return str_repeat('a', FieldLimits::get($key) + $extra);
    }

    public function test_limits_are_shared_with_the_front_end(): void
    {
        $this->get('/contact')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('fieldLimits', FieldLimits::LIMITS));
    }

    public function test_property_name_and_details_are_limited(): void
    {
        $this->actingAs(User::factory()->create());
        $base = ['project_id' => 'P-1', 'project_type_id' => 2, 'location_id' => 1];

        $this->post(route('save-property'), $base + ['name' => $this->text('property.name', 1)])
            ->assertSessionHasErrors('name');
        $this->post(route('save-property'), $base + ['name' => 'Ok', 'balcony' => $this->text('property.detail', 1)])
            ->assertSessionHasErrors('balcony');
        $this->post(route('save-property'), array_merge($base, ['name' => 'Ok', 'project_id' => $this->text('property.project_id', 1)]))
            ->assertSessionHasErrors('project_id');

        $this->post(route('save-property'), $base + [
            'name' => $this->text('property.name'),
            'balcony' => $this->text('property.detail'),
        ])->assertSessionHasNoErrors();
    }

    public function test_cms_text_fields_reject_values_over_their_limit(): void
    {
        $this->actingAs(User::factory()->create());

        $this->post(route('facility-store'), ['name' => $this->text('facility.name', 1)])
            ->assertSessionHasErrors('name');
        $this->post(route('facility-store'), ['name' => $this->text('facility.name')])
            ->assertSessionHasNoErrors();

        $this->post(route('testimonial-store'), [
            'name' => 'Rahim', 'rating' => 5, 'quote' => $this->text('testimonial.quote', 1),
        ])->assertSessionHasErrors('quote');

        $this->post(route('update-settings'), ['header_phone' => $this->text('settings.phone', 1)])
            ->assertSessionHasErrors('header_phone');
    }

    public function test_contact_message_fits_the_database_column(): void
    {
        $payload = ['name' => 'Rahim', 'email' => 'rahim@example.com', 'phone' => '01712345678'];

        $this->post(route('contact.store'), $payload + ['message' => $this->text('contact.message', 1)])
            ->assertSessionHasErrors('message');

        $this->post(route('contact.store'), $payload + ['message' => $this->text('contact.message')])
            ->assertSessionHasNoErrors();
        $this->assertDatabaseCount('contacts', 1);
    }

    public function test_chat_message_is_limited(): void
    {
        Http::fake();

        $this->postJson('/chatbot', ['message' => $this->text('chat.message', 1)])
            ->assertJsonValidationErrors('message');
        Http::assertNothingSent();
    }
}
