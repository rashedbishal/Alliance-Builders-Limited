<?php

namespace Tests\Feature;

use App\Services\ImageOptimizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageOptimizerWebpTest extends TestCase
{
    public function test_png_and_jpeg_uploads_are_stored_as_resized_webp(): void
    {
        if (! function_exists('imagewebp')) {
            $this->markTestSkipped('GD without WebP support.');
        }

        Storage::fake('public');

        foreach (['photo.png', 'photo.jpg'] as $name) {
            $file = UploadedFile::fake()->image($name, 3000, 2000);
            $this->assertSame('webp', ImageOptimizer::extension($file));

            $this->assertTrue(ImageOptimizer::optimizeAndStore($file, 'test', 'out.'.ImageOptimizer::extension($file), 'public', 1920));

            $path = Storage::disk('public')->path('test/out.webp');
            $this->assertSame('image/webp', mime_content_type($path));
            $this->assertSame([1920, 1280], array_slice(getimagesize($path), 0, 2));
        }
    }

    public function test_formats_gd_cannot_re_encode_keep_their_extension(): void
    {
        $this->assertSame('gif', ImageOptimizer::extension(UploadedFile::fake()->create('anim.gif', 10, 'image/gif')));
    }
}
