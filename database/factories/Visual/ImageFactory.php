<?php

namespace Database\Factories\Visual;

use App\Models\Properties\Project;
use App\Models\Releases\MediaCoverage;
use App\Models\Releases\Popup;
use App\Models\Visual\Gallery;
use App\Models\Visual\Image;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Image>
 */
class ImageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'path' => $this->faker->numerify('image-###').'.jpg',
            'title' => $this->faker->optional()->sentence(4),
            'description' => $this->faker->optional()->sentence(),
            'imageable_id' => null, // Will be set by forGallery() or other methods
            'imageable_type' => Gallery::class,
        ];
    }

    public function forGallery(Gallery $gallery): static
    {
        return $this->state(fn (array $attributes) => [
            'imageable_id' => $gallery->id,
            'imageable_type' => Gallery::class,
        ]);
    }

    public function forMediaCoverage(MediaCoverage $mediaCoverage): static
    {
        return $this->state(fn (array $attributes) => [
            'imageable_id' => $mediaCoverage->id,
            'imageable_type' => MediaCoverage::class,
        ]);
    }

    public function forPopup(Popup $popup): static
    {
        return $this->state(fn (array $attributes) => [
            'imageable_id' => $popup->id,
            'imageable_type' => Popup::class,
        ]);
    }

    public function forProject(Project $project): static
    {
        return $this->state(fn (array $attributes) => [
            'imageable_id' => $project->project_id,
            'imageable_type' => Project::class,
        ]);
    }
}
