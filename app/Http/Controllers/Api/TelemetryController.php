<?php

namespace App\Http\Controllers\Api;

use App\Models\Location;
use App\Services\ExternalTelemetryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TelemetryController
{
    public function __construct(
        protected ExternalTelemetryService $telemetry
    ) {}

    /**
     * GET /api/telemetry/weather?location_id= — hub weather via Laravel HTTP Client (Brief Slide 9).
     */
    public function weather(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'location_id' => ['required', 'integer', 'exists:locations,id'],
        ]);
        $location = Location::findOrFail($validated['location_id']);

        return response()->json([
            'data' => $this->telemetry->fetchHubWeather($location),
        ], 200);
    }

    /**
     * GET /api/telemetry/geocode?q= — hub geocoding via Laravel HTTP Client (Nominatim, Brief Slide 9).
     */
    public function geocode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'max:180'],
        ]);
        $hit = $this->telemetry->geocodeHub($validated['q']);
        if (!$hit) {
            return response()->json([
                'data' => [
                    'found' => false,
                    'latitude' => -6.1045,
                    'longitude' => 106.8805,
                    'city' => 'Jakarta',
                    'country' => 'Indonesia',
                    'display_name' => 'No match found for "' . $validated['q'] . '".',
                    'source' => 'Nominatim (no result)',
                ],
            ], 200);
        }

        return response()->json([
            'data' => [
                'found' => true,
                'latitude' => $hit['latitude'],
                'longitude' => $hit['longitude'],
                'city' => null,
                'country' => null,
                'display_name' => $hit['display_name'],
                'source' => 'OpenStreetMap Nominatim',
            ],
        ], 200);
    }
}
