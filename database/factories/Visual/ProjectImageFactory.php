<?php

namespace Database\Factories\Visual;

use App\Models\Properties\Project;
use App\Models\Visual\ProjectImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProjectImage>
 */
class ProjectImageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'image' => $this->faker->numerify('project-image-###').'.jpg',
            'project_id' => null, // Will be set by forProject() or in seeder
        ];
    }

    public function forProject(Project $project): static
    {
        return $this->state(fn (array $attributes) => [
            'project_id' => $project->project_id,
        ]);
    }
}
