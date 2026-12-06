<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('details', function (Blueprint $table) {
            $table->string('apartment_size', 300)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('details', function (Blueprint $table) {
            $table->string('apartment_size')->nullable()->change();
        });
    }
};
