<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Public sign-up is off unless REGISTRATION_ENABLED=true
 * (config('app.registration_enabled'), gated in routes/settings.php).
 */
class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    private const NEW_USER = [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ];

    public function test_registration_is_disabled_by_default()
    {
        $this->get(route('register'))->assertNotFound();

        $this->post(route('register.store'), self::NEW_USER)->assertNotFound();

        $this->assertGuest();
        $this->assertSame(0, User::count());
    }

    public function test_registration_screen_can_be_rendered_when_enabled()
    {
        config(['app.registration_enabled' => true]);

        $this->get(route('register'))->assertOk();
    }

    public function test_new_users_can_register_when_enabled()
    {
        config(['app.registration_enabled' => true]);

        $response = $this->post(route('register.store'), self::NEW_USER);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }
}
