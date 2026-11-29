<?php

namespace Database\Seeders;

use App\Models\Carrier;
use App\Models\Location;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the CargoTrace / DND Atlas Worldwide database (Brief Slide 14 & Slide 22).
     * Executes the complete relational seed from database/mysql_schema_and_seed.sql on MySQL,
     * or seeds equivalent Eloquent records on SQLite for automated testing.
     */
    public function run(): void
    {
        if (DB::getDriverName() === 'mysql') {
            $sqlPath = database_path('mysql_schema_and_seed.sql');
            if (File::exists($sqlPath)) {
                DB::unprepared(File::get($sqlPath));
            }
            return;
        }

        $password = Hash::make('password123');

        User::firstOrCreate(['email' => 'admin@cargotrace.id'], [
            'name' => 'Rendra Wijaya',
            'password' => $password,
            'role' => 'ADMIN',
            'company_name' => 'CargoTrace HQ',
            'avatar_initials' => 'RW',
        ]);

        User::firstOrCreate(['email' => 'budisiregar@cargotrace.id'], [
            'name' => 'Budiono Siregar',
            'password' => $password,
            'role' => 'OPERATOR',
            'company_name' => 'CargoTrace Operations Desk',
            'avatar_initials' => 'BS',
        ]);

        $ayu = User::firstOrCreate(['email' => 'ayu@nusantararetail.co.id'], [
            'name' => 'Ayu Lestari',
            'password' => $password,
            'role' => 'CUSTOMER',
            'company_name' => 'PT Nusantara Retail',
            'avatar_initials' => 'AL',
        ]);

        $hendrik = User::firstOrCreate(['email' => 'h.vanderberg@eurotech-bv.nl'], [
            'name' => 'Hendrik Van Der Berg',
            'password' => $password,
            'role' => 'CUSTOMER',
            'company_name' => 'EuroTech Industrial B.V.',
            'avatar_initials' => 'HB',
        ]);

        $carrier = Carrier::firstOrCreate(['code' => 'MSK'], [
            'name' => 'Maersk Line',
            'mode' => 'SEA',
            'contact_email' => 'ops@maersk.example',
            'fleet_summary' => 'Container Vessels',
            'active' => true,
        ]);

        $origin = Location::firstOrCreate(['code' => 'IDTPP'], [
            'name' => 'Port of Tanjung Priok',
            'city' => 'Jakarta',
            'country' => 'Indonesia',
            'type' => 'SEAPORT',
            'latitude' => -6.104500,
            'longitude' => 106.882700,
        ]);

        $dest = Location::firstOrCreate(['code' => 'NLRTM'], [
            'name' => 'Port of Rotterdam',
            'city' => 'Rotterdam',
            'country' => 'Netherlands',
            'type' => 'SEAPORT',
            'latitude' => 51.955500,
            'longitude' => 4.132800,
        ]);

        Shipment::firstOrCreate(['shipment_number' => 'SHP-2026-0001'], [
            'route_code' => 'RT-0101',
            'customer_id' => $ayu->id,
            'carrier_id' => $carrier->id,
            'mode' => 'SEA',
            'vehicle_ref' => 'MV Nusantara',
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'cargo_type' => 'Retail Electronics',
            'total_weight_kg' => 12500,
            'total_volume_cbm' => 42,
            'expected_departure' => '2026-11-01 08:00:00',
            'expected_arrival' => '2026-11-20 12:00:00',
            'estimated_arrival' => '2026-11-20 12:00:00',
            'actual_arrival' => '2026-11-20 11:30:00',
            'status' => 'DELIVERED',
        ]);

        Shipment::firstOrCreate(['shipment_number' => 'SHP-2026-0002'], [
            'route_code' => 'RT-0102',
            'customer_id' => $hendrik->id,
            'carrier_id' => $carrier->id,
            'mode' => 'SEA',
            'vehicle_ref' => 'MV EuroStar',
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'cargo_type' => 'Industrial Machinery',
            'total_weight_kg' => 18000,
            'total_volume_cbm' => 55,
            'expected_departure' => '2026-11-05 08:00:00',
            'expected_arrival' => '2026-11-25 12:00:00',
            'estimated_arrival' => '2026-11-26 06:00:00',
            'status' => 'IN_TRANSIT',
        ]);
    }
}
