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

    public function test_phone_photo_rotation_from_exif_is_applied(): void
    {
        if (! function_exists('imagewebp') || ! function_exists('exif_read_data')) {
            $this->markTestSkipped('GD WebP and EXIF support required.');
        }

        // 200x100 JPEG, red left half / blue right half, tagged "rotate 90° clockwise" (Orientation 6).
        $image = imagecreatetruecolor(200, 100);
        imagefilledrectangle($image, 0, 0, 99, 99, imagecolorallocate($image, 255, 0, 0));
        imagefilledrectangle($image, 100, 0, 199, 99, imagecolorallocate($image, 0, 0, 255));
        ob_start();
        imagejpeg($image, null, 95);
        $jpeg = ob_get_clean();
        $tiff = "II*\0".pack('V', 8).pack('v', 1).pack('vvVvv', 0x0112, 3, 1, 6, 0).pack('V', 0);
        $app1 = "\xFF\xE1".pack('n', strlen($tiff) + 8)."Exif\0\0".$tiff;
        $path = tempnam(sys_get_temp_dir(), 'exif').'.jpg';
        file_put_contents($path, substr($jpeg, 0, 2).$app1.substr($jpeg, 2));
        $this->assertSame(6, exif_read_data($path)['Orientation']);

        Storage::fake('public');
        $this->assertTrue(ImageOptimizer::optimizeAndStore(new UploadedFile($path, 'phone.jpg', 'image/jpeg', null, true), 'test', 'phone.webp'));

        // Displayed upright: 100 wide, 200 tall, with the left (red) half now on top.
        $out = imagecreatefromwebp(Storage::disk('public')->path('test/phone.webp'));
        $this->assertSame([100, 200], [imagesx($out), imagesy($out)]);
        $top = imagecolorsforindex($out, imagecolorat($out, 50, 20));
        $bottom = imagecolorsforindex($out, imagecolorat($out, 50, 180));
        $this->assertGreaterThan(200, $top['red']);
        $this->assertGreaterThan(200, $bottom['blue']);
        @unlink($path);
    }
}
