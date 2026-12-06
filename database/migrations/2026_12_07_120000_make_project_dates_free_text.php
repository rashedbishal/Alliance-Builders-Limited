<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Construction start and handover dates become free text: the owner gives them
 * as a year ("2027"), a month ("Mar 2027") or a full date, and the site shows
 * them exactly as typed. Existing dates are rewritten as "Mar 2024", which is
 * how the public pages already displayed them.
 */
return new class extends Migration
{
    private const COLUMNS = ['construction_start_date', 'handover_date'];

    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            foreach (self::COLUMNS as $column) {
                $table->string($column, 100)->nullable()->change();
            }
        });

        $this->rewrite(function (string $value): ?string {
            try {
                return Carbon::parse($value)->format('M Y');
            } catch (Throwable) {
                return $value;
            }
        });
    }

    public function down(): void
    {
        // Back to real dates: text that reads as a date becomes one ("Mar 2024"
        // becomes 2024-03-01); anything else ("Late 2027") cannot, and is cleared.
        $this->rewrite(function (string $value): ?string {
            foreach (['!M Y', '!Y-m-d', '!d M Y', '!Y'] as $format) {
                try {
                    $date = Carbon::createFromFormat($format, trim($value));
                } catch (Throwable) {
                    continue;
                }

                if ($date !== false) {
                    return $date->format('Y-m-d');
                }
            }

            return null;
        });

        Schema::table('projects', function (Blueprint $table) {
            foreach (self::COLUMNS as $column) {
                $table->date($column)->nullable()->change();
            }
        });
    }

    /** @param  callable(string): ?string  $convert */
    private function rewrite(callable $convert): void
    {
        DB::table('projects')->select(['id', ...self::COLUMNS])->orderBy('id')->each(function ($row) use ($convert) {
            $changes = [];

            foreach (self::COLUMNS as $column) {
                $value = $row->{$column};

                if ($value !== null && $value !== '') {
                    $converted = $convert((string) $value);

                    if ($converted !== $value) {
                        $changes[$column] = $converted;
                    }
                }
            }

            if ($changes) {
                DB::table('projects')->where('id', $row->id)->update($changes);
            }
        });
    }
};
