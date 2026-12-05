<?php

namespace App\Models\Releases;

use App\Models\Visual\Image;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphOne;

class Popup extends Model
{
    use HasFactory;

    protected function imagePath(): Attribute
    {

        $path = 'storage/popup/';

        return Attribute::make(
            get: fn ($value) => $value ? asset($path.$value) : null,
            set: fn ($value) => $value,
        );
    }

    public function image(): MorphOne
    {
        return $this->morphOne(Image::class, 'imageable', 'imageable_type', 'imageable_id', 'id');
    }
}
