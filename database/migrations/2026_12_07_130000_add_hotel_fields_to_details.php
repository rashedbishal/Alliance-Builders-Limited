<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Hotel & Resort projects have rooms and a star rating instead of apartment
 * unit details (bedroom, bathroom, ...). Both are empty for other projects.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('details', function (Blueprint $table) {
            $table->string('rooms')->nullable()->after('apartment_direction');
            $table->unsignedTinyInteger('star_rating')->nullable()->after('rooms');
        });
    }

    public function down(): void
    {
        Schema::table('details', function (Blueprint $table) {
            $table->dropColumn(['rooms', 'star_rating']);
        });
    }
};
