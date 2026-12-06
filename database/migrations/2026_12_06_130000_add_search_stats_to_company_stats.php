<?php

use App\Models\Config\PageContent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // The home "Find Your Perfect Property" strip used to be hard-coded; seed it into the
        // existing company_stats content without touching what the admin already edited.
        $section = PageContent::where('key', 'company_stats')->first();

        if (! $section) {
            return;
        }

        $content = $section->content;

        if (! isset($content['search_stats'])) {
            $content['search_stats'] = [
                ['value' => '124+', 'label' => 'Properties Listed'],
                ['value' => '25+', 'label' => 'Prime Locations'],
                ['value' => '3500+', 'label' => 'Happy Clients'],
                ['value' => '17+', 'label' => 'Years Experience'],
            ];
            $section->content = $content;
            $section->save();
        }
    }

    public function down(): void
    {
        $section = PageContent::where('key', 'company_stats')->first();

        if ($section) {
            $content = $section->content;
            unset($content['search_stats']);
            $section->content = $content;
            $section->save();
        }
    }
};
