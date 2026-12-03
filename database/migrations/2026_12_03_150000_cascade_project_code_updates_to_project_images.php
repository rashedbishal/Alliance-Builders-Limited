<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * project_images links to projects by the human-facing project code
 * (projects.project_id), and the key had no ON UPDATE rule, so MySQL refused
 * to change a project's code once it had gallery images. Let code changes
 * cascade to the gallery rows; delete behaviour is unchanged.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_images', function (Blueprint $table) {
            $table->dropForeign(['project_id']);
            $table->foreign('project_id')
                ->references('project_id')->on('projects')
                ->cascadeOnUpdate()
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('project_images', function (Blueprint $table) {
            $table->dropForeign(['project_id']);
            $table->foreign('project_id')
                ->references('project_id')->on('projects')
                ->cascadeOnDelete();
        });
    }
};
