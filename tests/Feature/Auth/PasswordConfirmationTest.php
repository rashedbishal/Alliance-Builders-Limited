<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Fortify's password-confirmation endpoints are deliberately disabled:
 * routes/settings.php overrides them to return 404.
 */
class PasswordConfirmationTest extends TestCase
{
    use RefreshDatabase;

    public function test_confirm_password_endpoints_are_disabled_for_authenticated_users()
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/user/confirm-password')->assertNotFound();
        $this->actingAs($user)->post('/user/confirm-password', ['password' => 'password'])->assertNotFound();
        $this->actingAs($user)->get('/user/confirmed-password-status')->assertNotFound();
    }

    public function test_confirm_password_endpoints_are_disabled_for_guests()
    {
        $this->get('/user/confirm-password')->assertNotFound();
        $this->get('/user/confirmed-password-status')->assertNotFound();
    }
}
