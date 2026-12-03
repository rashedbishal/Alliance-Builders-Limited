<?php

namespace Tests\Feature;

use App\Models\Properties\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PropertyUpdateCodeAndStatusTest extends TestCase
{
    use RefreshDatabase;

    private const TYPE = Project::class;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');

        DB::table('project_types')->insertOrIgnore([
            ['id' => 1, 'name' => 'Handover'],
            ['id' => 2, 'name' => 'Ongoing'],
            ['id' => 3, 'name' => 'Upcoming'],
            ['id' => 4, 'name' => 'Hotel & Resorts'],
        ]);
        DB::table('locations')->insertOrIgnore(['id' => 1, 'name' => 'Dhaka']);
    }

    /** A project with gallery images and every polymorphic attachment, keyed by $code. */
    private function makeProject(string $code, string $name = 'Hamid Villa', int $typeId = 2): Project
    {
        $project = new Project;
        $project->forceFill([
            'name' => $name,
            'address' => 'Mirpur',
            'project_id' => $code,
            'project_type_id' => $typeId,
            'location_id' => 1,
        ])->save();

        $facilityId = DB::table('facilities')->insertGetId(['name' => "Lift {$code}"]);
        $tagId = DB::table('tags')->insertGetId(['name' => "Tag {$code}", 'slug' => 'tag-'.ltrim($code, '#')]);

        DB::table('project_images')->insert([
            ['image' => "{$code}-a.webp", 'project_id' => $code],
            ['image' => "{$code}-b.webp", 'project_id' => $code],
        ]);
        DB::table('images')->insert(['path' => "{$code}-thumb.webp", 'imageable_id' => $code, 'imageable_type' => self::TYPE]);
        DB::table('videos')->insert(['path' => "{$code}.mp4", 'videoable_id' => $code, 'videoable_type' => self::TYPE]);
        DB::table('details')->insert(['bedroom' => '3', 'detailable_id' => $code, 'detailable_type' => self::TYPE]);
        DB::table('facilitable')->insert(['facility_id' => $facilityId, 'facilitable_id' => $code, 'facilitable_type' => self::TYPE]);
        DB::table('taggable')->insert(['tag_id' => $tagId, 'taggable_id' => $code, 'taggable_type' => self::TYPE]);
        DB::table('metadata')->insert(['meta_keyword' => 'kw', 'metadatable_id' => $code, 'metadatable_type' => self::TYPE]);

        return $project;
    }

    private function update(Project $project, array $overrides = [])
    {
        return $this->actingAs(User::factory()->create())->post(route('update-property'), array_merge([
            'project_id_db' => $project->id,
            'name' => $project->name,
            'address' => $project->address,
            'project_id' => $project->project_id,
            'project_type_id' => $project->project_type_id,
            'location_id' => 1,
            'bedroom' => 3,
        ], $overrides));
    }

    private function attachmentCounts(string $code): array
    {
        return [
            'project_images' => DB::table('project_images')->where('project_id', $code)->count(),
            'images' => DB::table('images')->where('imageable_type', self::TYPE)->where('imageable_id', $code)->count(),
            'videos' => DB::table('videos')->where('videoable_type', self::TYPE)->where('videoable_id', $code)->count(),
            'details' => DB::table('details')->where('detailable_type', self::TYPE)->where('detailable_id', $code)->count(),
            'facilitable' => DB::table('facilitable')->where('facilitable_type', self::TYPE)->where('facilitable_id', $code)->count(),
            'taggable' => DB::table('taggable')->where('taggable_type', self::TYPE)->where('taggable_id', $code)->count(),
            'metadata' => DB::table('metadata')->where('metadatable_type', self::TYPE)->where('metadatable_id', $code)->count(),
        ];
    }

    public function test_changing_the_project_code_carries_every_attachment_over(): void
    {
        $project = $this->makeProject('#103');

        $this->update($project, ['project_id' => '#104', 'name' => 'Hamid Villa 2'])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $project->refresh();
        $this->assertSame('#104', $project->project_id);
        $this->assertSame('Hamid Villa 2', $project->name);
        $this->assertSame(
            ['project_images' => 2, 'images' => 1, 'videos' => 1, 'details' => 1, 'facilitable' => 1, 'taggable' => 1, 'metadata' => 1],
            $this->attachmentCounts('#104'),
        );
        $this->assertSame(array_fill_keys(array_keys($this->attachmentCounts('#103')), 0), $this->attachmentCounts('#103'));

        // Relations resolve through the new code.
        $this->assertCount(2, $project->projectImages);
        $this->assertSame('#103-thumb.webp', $project->image->getRawOriginal('path'));
        $this->assertSame('3', $project->details->bedroom);
        $this->assertCount(1, $project->facilities);
        $this->assertCount(1, $project->tags);
    }

    public function test_leftover_rows_already_carrying_the_new_code_do_not_attach_to_the_project(): void
    {
        $project = $this->makeProject('#103');
        DB::table('details')->insert(['bedroom' => '9', 'detailable_id' => '#104', 'detailable_type' => self::TYPE]);

        $this->update($project, ['project_id' => '#104'])->assertSessionHas('success');

        $this->assertSame(1, $this->attachmentCounts('#104')['details']);
        $this->assertSame('3', $project->refresh()->details->bedroom);
    }

    public function test_changing_the_status_moves_gallery_files_to_the_new_folder(): void
    {
        $project = $this->makeProject('#103', typeId: 2);
        $disk = Storage::disk('public');
        $disk->put('properties/ongoingProject/#103-a.webp', 'a');
        $disk->put('properties/ongoingProject/#103-b.webp', 'b');
        $disk->put('properties/ongoingProject/someone-else.webp', 'x');

        $this->update($project, [
            'project_type_id' => 3,
            'project_images' => [UploadedFile::fake()->image('new.webp', 20, 20)],
        ])->assertSessionHasNoErrors()->assertSessionHas('success');

        $disk->assertExists('properties/upcomingProject/#103-a.webp');
        $disk->assertExists('properties/upcomingProject/#103-b.webp');
        $disk->assertMissing('properties/ongoingProject/#103-a.webp');
        $disk->assertMissing('properties/ongoingProject/#103-b.webp');
        // Other projects' files in the old folder are untouched.
        $disk->assertExists('properties/ongoingProject/someone-else.webp');

        // The image uploaded in the same save lands in the new folder too.
        $project->refresh();
        $this->assertCount(3, $project->projectImages);
        foreach ($project->projectImages as $image) {
            $this->assertStringStartsWith('storage/properties/upcomingProject/', $image->image);
            $disk->assertExists('properties/upcomingProject/'.$image->getRawOriginal('image'));
        }
    }

    public function test_a_project_code_used_by_another_project_is_rejected(): void
    {
        $this->makeProject('#200', 'Other Project');
        $project = $this->makeProject('#103');

        $this->update($project, ['project_id' => '#200', 'name' => 'Renamed'])
            ->assertSessionHasErrors(['project_id' => 'Another project already uses this Project ID.']);

        $project->refresh();
        $this->assertSame('#103', $project->project_id);
        $this->assertSame('Hamid Villa', $project->name);
    }

    public function test_an_ordinary_edit_still_saves_and_leaves_files_alone(): void
    {
        $project = $this->makeProject('#103');
        Storage::disk('public')->put('properties/ongoingProject/#103-a.webp', 'a');

        $this->update($project, ['address' => 'Section-12, Mirpur'])->assertSessionHas('success');

        $this->assertSame('Section-12, Mirpur', $project->refresh()->address);
        Storage::disk('public')->assertExists('properties/ongoingProject/#103-a.webp');
        $this->assertSame(2, $this->attachmentCounts('#103')['project_images']);
    }
}
