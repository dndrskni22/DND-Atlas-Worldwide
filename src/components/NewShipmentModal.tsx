import React, { useEffect, useState } from 'react';
import {
  Carrier,
  Location,
  LocationType,
  TransportMode,
  User,
  UserRole,
} from '../types/cargotrace';
import { Language, translateLocationType, translateMode } from '../i18n/translations';
import { ExternalApiService } from '../services/ExternalApiService';
import { ModeIconChip } from './CargoTraceUI';
import { X, AlertCircle, Plus, Compass, Building2 } from 'lucide-react';

interface NewShipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  carriers: Carrier[];
  locations: Location[];
  customers: User[];
  lang?: Language;
  onCreateLocation?: (payload: {
    code: string;
    name: string;
    city: string;
    country: string;
    type: LocationType;
    latitude: number;
    longitude: number;
  }) => Promise<Location | null>;
  onCreateShipment: (payload: {
    mode: TransportMode;
    route_code?: string;
    customer_id: number;
    carrier_id: number;
    origin_location_id: number;
    midpoint_location_id?: number | null;
    destination_location_id: number;
    vehicle_ref: string;
    cargo_type: string;
    total_weight_kg: number;
    total_volume_cbm: number;
    expected_departure: string;
    expected_arrival: string;
  }) => Promise<{ valid: boolean; status_code: number; message: string; errors: Record<string, string[]> }>;
}

export const NewShipmentModal: React.FC<NewShipmentModalProps> = ({
  isOpen,
  onClose,
  carriers,
  locations,
  customers,
  lang = 'id',
  onCreateLocation,
  onCreateShipment,
}) => {
  const [mode, setMode] = useState<TransportMode>(TransportMode.SEA);
  const [customerId, setCustomerId] = useState<number>(customers[0]?.id || 4);
  const [carrierId, setCarrierId] = useState<number>(1);
  const [originId, setOriginId] = useState<number>(1); // IDTPP Seaport
  const [hasMidpoint, setHasMidpoint] = useState<boolean>(false);
  const [midpointId, setMidpointId] = useState<number>(3); // SGSIN Singapore Transit
  const [destinationId, setDestinationId] = useState<number>(5); // NLRTM Seaport
  const [customRouteCode, setCustomRouteCode] = useState<string>('');
  const [vehicleRef, setVehicleRef] = useState('MV Java Horizon · Voy 512W');
  const [cargoType, setCargoType] = useState('Industrial Electrical Switchgear');
  const [weightKg, setWeightKg] = useState<number>(28500);
  const [volumeCbm, setVolumeCbm] = useState<number>(84);
  const [expectedDep, setExpectedDep] = useState('2026-11-06T08:00');
  const [expectedArr, setExpectedArr] = useState('2026-11-24T16:00');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Inline New Dermaga / Hub Builder State
  const [showInlineHubForm, setShowInlineHubForm] = useState<
    false | 'origin' | 'midpoint' | 'destination'
  >(false);
  const [hubCode, setHubCode] = useState('');
  const [hubName, setHubName] = useState('');
  const [hubCity, setHubCity] = useState('');
  const [hubCountry, setHubCountry] = useState('Indonesia');
  const [hubType, setHubType] = useState<LocationType>(LocationType.SEAPORT);
  const [hubLat, setHubLat] = useState<number>(-6.9482);
  const [hubLng, setHubLng] = useState<number>(110.4239);
  const [hubGeocoding, setHubGeocoding] = useState(false);

  const isId = lang === 'id';

  const originObj = locations.find((l) => l.id === Number(originId));
  const midObj = hasMidpoint ? locations.find((l) => l.id === Number(midpointId)) : undefined;
  const destObj = locations.find((l) => l.id === Number(destinationId));
  const suggestedRouteCode =
    hasMidpoint && midObj
      ? `RT-0${originObj?.id || 1}${midObj.id}${destObj?.id || 2}-${originObj?.code || 'ORIG'}-${midObj.code}-${destObj?.code || 'DEST'}`
      : `RT-0${originObj?.id || 1}${destObj?.id || 2}-${originObj?.code || 'ORIG'}-${destObj?.code || 'DEST'}`;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const expectedHubTypeForMode = (m: TransportMode): LocationType =>
    m === TransportMode.SEA
      ? LocationType.SEAPORT
      : m === TransportMode.AIR
      ? LocationType.AIRPORT
      : LocationType.DEPOT;

  const handleModePreset = (newMode: TransportMode) => {
    setMode(newMode);
    setValidationError(null);
    setFieldErrors({});
    setHubType(expectedHubTypeForMode(newMode));
    if (newMode === TransportMode.SEA) {
      setCarrierId(1);
      setOriginId(1);
      setMidpointId(3); // SGSIN Singapore
      setDestinationId(5);
      setVehicleRef('MV Java Horizon · Voy 512W');
    } else if (newMode === TransportMode.AIR) {
      setCarrierId(3);
      setOriginId(7); // CGK
      setMidpointId(28); // DXB Dubai
      setDestinationId(9); // AMS
      setVehicleRef('Flight ST-850 · Boeing 777F');
    } else {
      setCarrierId(5);
      setOriginId(11); // IDCKG Depot
      setMidpointId(12); // IDBDG Bandung
      setDestinationId(13); // IDSLO Depot
      setVehicleRef('B 9501 UXT · Mercedes Actros HGV Class 1');
    }
  };

  const computeGeographicMidpoint = () => {
    const o = locations.find((l) => l.id === Number(originId));
    const d = locations.find((l) => l.id === Number(destinationId));
    if (o && d) {
      return {
        lat: Number(((o.latitude + d.latitude) / 2).toFixed(4)),
        lng: Number(((o.longitude + d.longitude) / 2).toFixed(4)),
      };
    }
    return { lat: -6.9482, lng: 110.4239 };
  };

  const handleOpenInlineHub = (target: 'origin' | 'midpoint' | 'destination') => {
    setShowInlineHubForm(target);
    setHubType(expectedHubTypeForMode(mode));
    if (target === 'midpoint') {
      setHasMidpoint(true);
      const geoMid = computeGeographicMidpoint();
      const oCode = originObj?.code || 'ORIG';
      const dCode = destObj?.code || 'DEST';
      setHubCode(`MID-${oCode.slice(0, 2)}${dCode.slice(0, 2)}`.toUpperCase());
      setHubName(
        isId
          ? `Titik Transit ${originObj?.city || 'Asal'} - ${destObj?.city || 'Tujuan'}`
          : `Midpoint Transit ${originObj?.city || 'Origin'} - ${destObj?.city || 'Dest'}`
      );
      setHubCity(
        isId
          ? `Transit ${originObj?.city || ''} / ${destObj?.city || ''}`.trim()
          : `Transit Hub`
      );
      setHubCountry(originObj?.country || 'International Waters / Transit');
      setHubLat(geoMid.lat);
      setHubLng(geoMid.lng);
      return;
    }
    if (mode === TransportMode.SEA) {
      setHubCode('IDSRG');
      setHubName('Dermaga Tanjung Emas');
      setHubCity('Semarang');
      setHubCountry('Indonesia');
      setHubLat(-6.9482);
      setHubLng(110.4239);
    } else if (mode === TransportMode.AIR) {
      setHubCode('DPS');
      setHubName('Terminal Kargo I Gusti Ngurah Rai');
      setHubCity('Denpasar');
      setHubCountry('Indonesia');
      setHubLat(-8.7482);
      setHubLng(115.2126);
    } else {
      setHubCode('IDBDG');
      setHubName('Depo Logistik Gedebage');
      setHubCity('Bandung');
      setHubCountry('Indonesia');
      setHubLat(-6.9457);
      setHubLng(107.6928);
    }
  };

  const handleSaveInlineHub = async () => {
    if (!onCreateLocation || !hubCode.trim() || !hubName.trim()) return;
    const created = await onCreateLocation({
      code: hubCode.trim().toUpperCase(),
      name: hubName.trim(),
      city: hubCity.trim() || hubName.trim(),
      country: hubCountry.trim() || 'Indonesia',
      type: hubType,
      latitude: Number(hubLat),
      longitude: Number(hubLng),
    });
    if (!created) return;
    if (showInlineHubForm === 'origin') {
      setOriginId(created.id);
    } else if (showInlineHubForm === 'midpoint') {
      setHasMidpoint(true);
      setMidpointId(created.id);
    } else if (showInlineHubForm === 'destination') {
      setDestinationId(created.id);
    }
    setShowInlineHubForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setFieldErrors({});

    const depIso = expectedDep.endsWith('Z') ? expectedDep : `${expectedDep}:00Z`;
    const arrIso = expectedArr.endsWith('Z') ? expectedArr : `${expectedArr}:00Z`;

    const res = await onCreateShipment({
      mode,
      route_code: customRouteCode.trim() || suggestedRouteCode,
      customer_id: Number(customerId),
      carrier_id: Number(carrierId),
      origin_location_id: Number(originId),
      midpoint_location_id: hasMidpoint ? Number(midpointId) : null,
      destination_location_id: Number(destinationId),
      vehicle_ref: vehicleRef,
      cargo_type: cargoType,
      total_weight_kg: Number(weightKg),
      total_volume_cbm: Number(volumeCbm),
      expected_departure: depIso,
      expected_arrival: arrIso,
    });

    if (!res.valid) {
      setValidationError(`HTTP ${res.status_code} Validation Error: ${res.message}`);
      setFieldErrors(res.errors);
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#072D59]/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-label="Create new multimodal shipment"
    >
      <div className="bg-white border border-[#E3E9F3] rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#F4F7FB] border-b border-[#E3E9F3] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-[16px] sm:text-[17px] font-bold text-[#072D59]">
              {isId
                ? 'Buat Rute & Pengiriman Multimoda Baru'
                : 'Create New Multimodal Route & Shipment'}
            </h2>
            <p className="text-[12px] sm:text-[12.5px] text-[#475569]">
              {isId
                ? 'Daftarkan rute & pengiriman baru, tambahkan titik tengah/transit (opsional), atau buat dermaga/hub baru.'
                : 'Register a new route & waybill, add an optional midpoint/transit stop, or create a custom hub inline.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new shipment modal"
            className="p-1.5 rounded-lg text-[#6B7A93] hover:text-[#072D59] hover:bg-[#DBF2FC]/50 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-[12.5px] overflow-y-auto">
          {validationError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FFF0F3] border border-[#FD6E88] text-[#9F1D35] space-y-1"
            >
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#FD6E88]" />
                <span>{validationError}</span>
              </div>
              {Object.entries(fieldErrors).map(([field, msgs]) => (
                <div key={field} className="text-[11.5px] pl-5">
                  • <strong>{field}:</strong> {msgs.join(' ')}
                </div>
              ))}
            </div>
          )}

          {/* Transport Mode Selector */}
          <div>
            <label className="block text-[11.5px] font-semibold text-[#072D59] mb-1.5">
              {isId
                ? '1. Pilih Moda Transportasi Utama'
                : '1. Select Primary Transport Mode (Option A)'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[TransportMode.SEA, TransportMode.AIR, TransportMode.ROAD].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModePreset(m)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                    mode === m
                      ? 'bg-[#DBF2FC]/60 border-[#072D59] ring-1 ring-[#072D59]'
                      : 'bg-white border-[#E3E9F3] hover:bg-[#F4F7FB]'
                  }`}
                >
                  <ModeIconChip mode={m} size="sm" lang={lang} />
                  <div>
                    <div className="font-bold text-[#072D59] text-[12.5px]">
                      {translateMode(m, lang)}
                    </div>
                    <div className="text-[10.5px] text-[#6B7A93]">
                      {m === TransportMode.SEA
                        ? isId
                          ? 'Dermaga → Dermaga'
                          : 'Seaport → Seaport'
                        : m === TransportMode.AIR
                        ? isId
                          ? 'Bandara → Bandara'
                          : 'Airport → Airport'
                        : isId
                        ? 'Depo Darat → Depo'
                        : 'Depot / Intermodal'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Inline New Dermaga / Bandara / Depo Creator */}
          {showInlineHubForm && onCreateLocation && (
            <div className="p-3.5 rounded-xl bg-[#F0F7FF] border border-[#93C5FD] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#072D59]" />
                  <span className="font-bold text-[#072D59] text-[12.5px]">
                    {isId
                      ? `Tambah Dermaga / Hub Baru (${
                          showInlineHubForm === 'origin'
                            ? 'Untuk Lokasi Asal'
                            : showInlineHubForm === 'midpoint'
                            ? 'Untuk Titik Tengah / Transit'
                            : 'Untuk Lokasi Tujuan'
                        })`
                      : `Add New Pier / Hub (${
                          showInlineHubForm === 'origin'
                            ? 'For Origin'
                            : showInlineHubForm === 'midpoint'
                            ? 'For Midpoint / Transit'
                            : 'For Destination'
                        })`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {showInlineHubForm === 'midpoint' && (
                    <button
                      type="button"
                      onClick={() => {
                        const geoMid = computeGeographicMidpoint();
                        setHubLat(geoMid.lat);
                        setHubLng(geoMid.lng);
                      }}
                      className="text-[11px] font-semibold px-2 py-1 rounded bg-[#DBEAFE] text-[#1D4ED8] hover:bg-[#BFDBFE] cursor-pointer"
                    >
                      {isId
                        ? 'Hitung Titik Tengah Origin ↔ Destination'
                        : 'Auto Midpoint Coordinates'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowInlineHubForm(false)}
                    className="text-[11px] font-semibold text-[#475569] hover:text-[#072D59]"
                  >
                    {isId ? 'Tutup' : 'Close'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#072D59] mb-1">
                    {isId ? 'Kode (UN/LOCODE / IATA)' : 'Hub Code'}
                  </label>
                  <input
                    type="text"
                    value={hubCode}
                    onChange={(e) => setHubCode(e.target.value)}
                    placeholder="e.g. IDSRG"
                    className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[12px] font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#072D59] mb-1">
                    {isId ? 'Nama Dermaga / Titik Transit / Hub' : 'Facility / Midpoint Name'}
                  </label>
                  <input
                    type="text"
                    value={hubName}
                    onChange={(e) => setHubName(e.target.value)}
                    placeholder={isId ? 'contoh: Dermaga Tanjung Emas' : 'e.g. Tanjung Emas Pier'}
                    className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#072D59] mb-1">
                    {isId ? 'Tipe Fasilitas' : 'Facility Type'}
                  </label>
                  <select
                    value={hubType}
                    onChange={(e) => setHubType(e.target.value as LocationType)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[12px]"
                  >
                    <option value={LocationType.SEAPORT}>{translateLocationType(LocationType.SEAPORT, lang)}</option>
                    <option value={LocationType.AIRPORT}>{translateLocationType(LocationType.AIRPORT, lang)}</option>
                    <option value={LocationType.DEPOT}>{translateLocationType(LocationType.DEPOT, lang)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#072D59] mb-1">
                    {isId ? 'Kota' : 'City'}
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={hubCity}
                      onChange={(e) => setHubCity(e.target.value)}
                      placeholder="Semarang"
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[12px]"
                    />
                    <button
                      type="button"
                      disabled={hubGeocoding}
                      onClick={async () => {
                        setHubGeocoding(true);
                        const res = await ExternalApiService.geocodePlaceName(
                          hubCity || hubName || 'Semarang'
                        );
                        setHubLat(res.latitude);
                        setHubLng(res.longitude);
                        if (res.country) setHubCountry(res.country);
                        setHubGeocoding(false);
                      }}
                      className="px-2 py-1 rounded-lg bg-[#2563EB] text-white text-[11px] font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer"
                      title={isId ? 'Cari koordinat otomatis' : 'Auto geocode coordinates'}
                    >
                      <Compass className="w-3 h-3" />
                      <span>{hubGeocoding ? '...' : 'Lat/Lng'}</span>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#072D59] mb-1">
                    {isId ? 'Negara' : 'Country'}
                  </label>
                  <input
                    type="text"
                    value={hubCountry}
                    onChange={(e) => setHubCountry(e.target.value)}
                    placeholder="Indonesia"
                    className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#072D59] mb-1">Lat</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={hubLat}
                      onChange={(e) => setHubLat(Number(e.target.value))}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2 py-1.5 text-[11.5px] font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#072D59] mb-1">Lng</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={hubLng}
                      onChange={(e) => setHubLng(Number(e.target.value))}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2 py-1.5 text-[11.5px] font-mono-tabular"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSaveInlineHub}
                  className="px-3 py-1.5 rounded-lg bg-[#072D59] hover:bg-[#051F3E] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isId ? 'Simpan & Pakai Lokasi Ini' : 'Save & Select This Location'}
                  </span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="new-shipment-customer"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Akun Pelanggan' : 'Customer Account'}
              </label>
              <select
                id="new-shipment-customer"
                value={customerId}
                onChange={(e) => setCustomerId(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              >
                {customers
                  .filter((u) => u.role === UserRole.CUSTOMER)
                  .map((cust) => (
                    <option key={cust.id} value={cust.id}>
                      {cust.company_name} ({cust.name})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-shipment-carrier"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId
                  ? `Maskapai / Operator (Wajib sesuai ${mode})`
                  : `Carrier Operator (Must match ${mode})`}
              </label>
              <select
                id="new-shipment-carrier"
                value={carrierId}
                onChange={(e) => setCarrierId(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              >
                {carriers.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.mode}] {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label
                  htmlFor="new-shipment-origin"
                  className="block text-[11.5px] font-semibold text-[#243350]"
                >
                  {isId ? 'Dermaga / Lokasi Asal (Origin)' : 'Origin Pier / Hub'}
                </label>
                {onCreateLocation && (
                  <button
                    type="button"
                    onClick={() => handleOpenInlineHub('origin')}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    {isId ? '+ Dermaga/Hub Baru' : '+ New Pier/Hub'}
                  </button>
                )}
              </div>
              <select
                id="new-shipment-origin"
                value={originId}
                onChange={(e) => setOriginId(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    [{l.type}] {l.name} ({l.code} · {l.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label
                  htmlFor="new-shipment-destination"
                  className="block text-[11.5px] font-semibold text-[#243350]"
                >
                  {isId ? 'Dermaga / Lokasi Tujuan (Destination)' : 'Destination Pier / Hub'}
                </label>
                {onCreateLocation && (
                  <button
                    type="button"
                    onClick={() => handleOpenInlineHub('destination')}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    {isId ? '+ Dermaga/Hub Baru' : '+ New Pier/Hub'}
                  </button>
                )}
              </div>
              <select
                id="new-shipment-destination"
                value={destinationId}
                onChange={(e) => setDestinationId(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    [{l.type}] {l.name} ({l.code} · {l.city})
                  </option>
                ))}
              </select>
            </div>

            {/* OPTIONAL MIDPOINT / TITIK TENGAH BETWEEN ORIGIN AND DESTINATION */}
            <div className="sm:col-span-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#DCE4F0] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="new-shipment-toggle-midpoint"
                    type="checkbox"
                    checked={hasMidpoint}
                    onChange={(e) => setHasMidpoint(e.target.checked)}
                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#072D59] focus:ring-[#072D59]"
                  />
                  <span className="text-[12px] font-bold text-[#072D59]">
                    {isId
                      ? 'Tambahkan Titik Tengah / Transit di Antara Origin & Destination'
                      : 'Add Midpoint / Transit Stop Between Origin & Destination'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#E2E8F0] text-[#475569] text-[10.5px] font-semibold">
                    {isId ? 'Opsional' : 'Optional'}
                  </span>
                </label>

                {hasMidpoint && onCreateLocation && (
                  <button
                    type="button"
                    onClick={() => handleOpenInlineHub('midpoint')}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    {isId
                      ? '+ Buat Titik Tengah Baru (Koordinat Otomatis)'
                      : '+ Create New Midpoint (Auto Coords)'}
                  </button>
                )}
              </div>

              {hasMidpoint ? (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="new-shipment-midpoint"
                        className="block text-[11px] font-semibold text-[#243350] mb-1"
                      >
                        {isId
                          ? 'Pilih Dermaga / Hub Titik Tengah (Transit)'
                          : 'Select Midpoint / Transit Hub'}
                      </label>
                      <select
                        id="new-shipment-midpoint"
                        value={midpointId}
                        onChange={(e) => setMidpointId(Number(e.target.value))}
                        className="w-full bg-white border border-[#CBD5E1] rounded-lg px-3 py-2 text-[12.5px]"
                      >
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>
                            [{l.type}] {l.name} ({l.code} · {l.city})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-2.5 text-[11px]">
                      <div className="text-[#64748B] font-medium">
                        {isId ? 'Alur Rute 3-Titik:' : '3-Point Route Flow:'}
                      </div>
                      <div className="font-bold text-[#072D59] font-mono-tabular mt-0.5 truncate">
                        {originObj?.code || 'ORIG'} →{' '}
                        <span className="text-[#2563EB]">{midObj?.code || 'MID'}</span> →{' '}
                        {destObj?.code || 'DEST'}
                      </div>
                      <div className="text-[10px] text-[#475569] truncate">
                        {originObj?.city} → {midObj?.city} → {destObj?.city}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-[11.5px] text-[#64748B] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isId
                      ? `Rute langsung: ${originObj?.city || 'Origin'} (${originObj?.code || ''}) → ${destObj?.city || 'Destination'} (${destObj?.code || ''}) tanpa titik transit tengah.`
                      : `Direct corridor: ${originObj?.city || 'Origin'} (${originObj?.code || ''}) → ${destObj?.city || 'Destination'} (${destObj?.code || ''}) without intermediate stop.`}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="new-shipment-routecode"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId
                  ? 'Kode Rute / Koridor Baru (Otomatis atau Kustom)'
                  : 'Route / Corridor Code (Auto or Custom)'}
              </label>
              <input
                id="new-shipment-routecode"
                type="text"
                value={customRouteCode}
                onChange={(e) => setCustomRouteCode(e.target.value)}
                placeholder={suggestedRouteCode}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px] font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="new-shipment-vehicle"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId
                  ? 'Nama Kapal / No. Penerbangan / Plat Truk'
                  : 'Vehicle Reference (Vessel / Flight / Plate)'}
              </label>
              <input
                id="new-shipment-vehicle"
                type="text"
                required
                value={vehicleRef}
                onChange={(e) => setVehicleRef(e.target.value)}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="new-shipment-cargo"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Jenis Kargo & Deskripsi Barang' : 'Cargo Type & Commodity Description'}
              </label>
              <input
                id="new-shipment-cargo"
                type="text"
                required
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value)}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px]"
              />
            </div>

            <div>
              <label
                htmlFor="new-shipment-weight"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Total Berat Kotor (kg)' : 'Total Gross Weight (kg)'}
              </label>
              <input
                id="new-shipment-weight"
                type="number"
                min={1}
                required
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px] font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="new-shipment-volume"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Total Volume Kubikasi (CBM)' : 'Total Volume (CBM)'}
              </label>
              <input
                id="new-shipment-volume"
                type="number"
                min={1}
                required
                value={volumeCbm}
                onChange={(e) => setVolumeCbm(Number(e.target.value))}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px] font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="new-shipment-dep"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Jadwal Keberangkatan (UTC)' : 'Expected Departure (UTC)'}
              </label>
              <input
                id="new-shipment-dep"
                type="datetime-local"
                required
                value={expectedDep}
                onChange={(e) => setExpectedDep(e.target.value)}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px] font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="new-shipment-arr"
                className="block text-[11.5px] font-semibold text-[#243350] mb-1"
              >
                {isId ? 'Jadwal Tiba / Estimasi Awal (UTC)' : 'Expected Arrival (UTC)'}
              </label>
              <input
                id="new-shipment-arr"
                type="datetime-local"
                required
                value={expectedArr}
                onChange={(e) => setExpectedArr(e.target.value)}
                className="w-full bg-white border border-[#E3E9F3] rounded-lg px-3 py-2 text-[12.5px] font-mono-tabular"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E3E9F3] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11.5px] text-[#475569]">
              {isId ? (
                <>
                  Rute & pengiriman baru dimulai dengan status <strong>Dibuat (Created)</strong>.
                </>
              ) : (
                <>
                  New route & shipment starts in <strong>Created</strong> status.
                </>
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E3E9F3] text-[#243350] text-[12.5px] font-medium hover:bg-[#F4F7FB]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#072D59] text-white text-[12.5px] font-semibold hover:bg-[#051F3E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isId ? 'Simpan Rute & Pengiriman' : 'Create Route & Shipment'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

