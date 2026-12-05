<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The React UI supports an optional transit midpoint per shipment
     * (added 29 Nov 2026); the shipments table had no column for it.
     */
    public function up(): void
    {
        Schema::table('shipments', function (Blueprint $table) {
            $table->foreignId('midpoint_location_id')->nullable()->after('origin_location_id')->constrained('locations')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('shipments', function (Blueprint $table) {
            $table->dropForeign(['midpoint_location_id']);
            $table->dropColumn('midpoint_location_id');
        });
    }
};
