<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * All 64 districts of Bangladesh, so the CMS location dropdown covers the whole country.
     * Existing rows are never renamed or removed (properties point at them); a district is
     * skipped when it, or an older spelling of it, already exists.
     */
    private const DISTRICTS = [
        // Dhaka division
        'Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Manikganj',
        'Munshiganj', 'Narayanganj', 'Narsingdi', 'Rajbari', 'Shariatpur', 'Tangail',
        // Chattogram division
        'Bandarban', 'Brahmanbaria', 'Chandpur', 'Chattogram', "Cox's Bazar", 'Cumilla', 'Feni',
        'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati',
        // Rajshahi division
        'Bogura', 'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Rajshahi', 'Sirajganj',
        // Khulna division
        'Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Khulna', 'Kushtia', 'Magura', 'Meherpur',
        'Narail', 'Satkhira',
        // Barishal division
        'Barguna', 'Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur',
        // Sylhet division
        'Habiganj', 'Moulvibazar', 'Sunamganj', 'Sylhet',
        // Rangpur division
        'Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Rangpur', 'Thakurgaon',
        // Mymensingh division
        'Jamalpur', 'Mymensingh', 'Netrokona', 'Sherpur',
    ];

    /** Older / alternative spellings already in use count as the same district. */
    private const ALIASES = [
        'Chattogram' => ['Chittagong'],
        'Cumilla' => ['Comilla'],
        'Barishal' => ['Barisal'],
        'Bogura' => ['Bogra'],
        'Jashore' => ['Jessore'],
        'Chapainawabganj' => ['Chapai Nawabganj', 'Nawabganj'],
        'Jhalokati' => ['Jhalakathi', 'Jhalokathi'],
        'Moulvibazar' => ['Maulvibazar', 'Moulvi Bazar'],
        'Netrokona' => ['Netrakona'],
        'Khagrachhari' => ['Khagrachari'],
        'Lakshmipur' => ['Laxmipur'],
        "Cox's Bazar" => ['Coxs Bazar', 'Cox Bazar'],
    ];

    public function up(): void
    {
        $existing = DB::table('locations')->pluck('name')
            ->map(fn ($name) => mb_strtolower(trim($name)))
            ->all();

        $now = now();
        $rows = [];

        foreach (self::DISTRICTS as $district) {
            $names = array_merge([$district], self::ALIASES[$district] ?? []);
            $alreadyThere = collect($names)->contains(fn ($n) => in_array(mb_strtolower($n), $existing, true));

            if (! $alreadyThere) {
                $rows[] = ['name' => $district, 'created_at' => $now, 'updated_at' => $now];
            }
        }

        if ($rows) {
            DB::table('locations')->insert($rows);
        }
    }

    /**
     * Removes only the districts this migration added and that no property uses.
     */
    public function down(): void
    {
        DB::table('locations')
            ->whereIn('name', self::DISTRICTS)
            ->where('created_at', '>=', '2026-12-03')
            ->whereNotIn('id', DB::table('projects')->whereNotNull('location_id')->select('location_id'))
            ->delete();
    }
};
