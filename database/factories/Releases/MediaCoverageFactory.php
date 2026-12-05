<?php

namespace Database\Factories\Releases;

use App\Models\Releases\MediaCoverage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaCoverage>
 */
class MediaCoverageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'media_title' => $this->faker->sentence(5),
            'media_type' => $this->faker->randomElement(['newspaper', 'online', 'tv', 'magazine', 'radio']),
            'news_hyperlink' => $this->faker->url(),
            'isFeatured' => false,
        ];
    }
}
