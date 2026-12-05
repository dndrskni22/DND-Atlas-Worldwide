// DND Atlas API client — talks to the Laravel 12 + MySQL backend (Sanctum).
// Reference: CargoTrace UAS Brief (Slides 9, 12, 13). The React UI is unchanged;
// this module is the only place that knows about HTTP. All responses are mapped
// to the app's domain types in ./types/cargotrace so screens never see raw API
// field names (e.g. event_code -> event_type, recorded_by_user_id -> created_by_user_id).
import {
  AuditLogEntry,
  Carrier,
  EtaEvaluationResult,
  GroupConfigSettings,
  Location,
  ModeEventType,
  NotificationItem,
  SeverityLevel,
  Shipment,
  ShipmentException,
  ShipmentItem,
  ShipmentStatus,
  TransportMode,
  User,
  UserRole,
} from '../types/cargotrace';
import { GROUP_SCENARIO_PRESETS, classifyShipmentScenarioGroup } from './CargoTraceService';

const STORAGE_KEY = 'dnd_atlas_auth';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export interface StoredAuth {
  user: User;
  token: string | null;
}

export function getStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (!parsed || !parsed.user || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredAuth(user: User, token: string | null): void {
  try {
    if (!token) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }));
  } catch {
    // Storage unavailable (private mode, etc.) — session-only auth still works.
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

let authToken: string | null = getStoredAuth()?.token ?? null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...((init.headers as Record<string, string> | undefined) || {}),
  };
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch (e) {
    throw new ApiError(0, 'Network error: could not reach the API.');
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (!res.ok) {
    const message =
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error === 'string' && body.error) ||
      `Request failed (${res.status}).`;
    const errors = (body.errors as Record<string, string[]> | undefined) || undefined;
    throw new ApiError(res.status, message, errors);
  }
  return body as T;
}

const toIso = (v: string | null | undefined): string => {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
};

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function mapUser(u: Record<string, unknown>): User {
  return {
    id: num(u.id),
    name: String(u.name ?? ''),
    email: String(u.email ?? ''),
    role: (u.role as UserRole) ?? UserRole.CUSTOMER,
    company_name: String(u.company_name ?? ''),
    avatar_initials: String(u.avatar_initials ?? ''),
  };
}

export function mapCarrier(c: Record<string, unknown>): Carrier {
  return {
    id: num(c.id),
    code: String(c.code ?? ''),
    name: String(c.name ?? ''),
    mode: c.mode as TransportMode,
    contact_email: String(c.contact_email ?? ''),
    fleet_summary: String(c.fleet_summary ?? ''),
    active: Boolean(c.active),
  };
}

export function mapLocation(l: Record<string, unknown>): Location {
  return {
    id: num(l.id),
    code: String(l.code ?? ''),
    name: String(l.name ?? ''),
    city: String(l.city ?? ''),
    country: String(l.country ?? ''),
    type: l.type as Location['type'],
    latitude: num(l.latitude),
    longitude: num(l.longitude),
  };
}

export function mapShipmentItem(i: Record<string, unknown>): ShipmentItem {
  return {
    id: num(i.id),
    shipment_id: num(i.shipment_id),
    sku: String(i.sku ?? ''),
    description: String(i.description ?? ''),
    quantity: num(i.quantity, 1),
    unit_type: (i.unit_type ?? i.unit ?? 'CARTON') as ShipmentItem['unit_type'],
    weight_kg: num(i.weight_kg),
    volume_cbm: num(i.volume_cbm),
    hs_code: String(i.hs_code ?? ''),
  };
}

export function mapTrackingEvent(
  e: Record<string, unknown>,
  usersById: Map<number, User>,
): {
  event: import('../types/cargotrace').TrackingEvent;
} {
  const recordedById = num(e.recorded_by_user_id ?? e.created_by_user_id);
  const event = {
    id: num(e.id),
    shipment_id: num(e.shipment_id),
    event_type: (e.event_code ?? e.event_type) as ModeEventType,
    status_after: (e.resulting_status ?? e.status_after ?? null) as ShipmentStatus | null,
    event_timestamp: toIso(String(e.occurred_at ?? e.event_timestamp ?? '')),
    location_id: e.location_id == null ? null : num(e.location_id),
    location_name: String(e.location_name ?? ''),
    latitude: num(e.latitude),
    longitude: num(e.longitude),
    description: String(e.description ?? ''),
    is_exception: Boolean(e.is_exception),
    created_by_user_id: recordedById,
    created_by_name:
      (e.created_by_name as string | undefined) ||
      usersById.get(recordedById)?.name ||
      `User #${recordedById}`,
  };
  return { event };
}

export function mapException(
  x: Record<string, unknown>,
  usersById: Map<number, User>,
  shipmentNumber?: string,
): ShipmentException {
  const reportedById = num(x.reported_by_user_id);
  return {
    id: num(x.id),
    shipment_id: num(x.shipment_id),
    shipment_number:
      (x.shipment_number as string | undefined) || shipmentNumber || '',
    exception_type: x.exception_type as ShipmentException['exception_type'],
    severity: x.severity as SeverityLevel,
    status: x.status as ShipmentException['status'],
    title: String(x.title ?? ''),
    description: String(x.description ?? ''),
    resolution_notes: (x.resolution_notes as string | null) ?? null,
    detected_at: toIso(String(x.detected_at ?? '')),
    resolved_at: x.resolved_at ? toIso(String(x.resolved_at)) : null,
    reported_by_user_id: reportedById,
    reported_by_name:
      (x.reported_by_name as string | undefined) ||
      usersById.get(reportedById)?.name ||
      `User #${reportedById}`,
  };
}

export function mapShipment(
  s: Record<string, unknown>,
  locationsById: Map<number, Location>,
  usersById: Map<number, User>,
): Shipment {
  const customer = s.customer as Record<string, unknown> | undefined;
  const base: Shipment = {
    id: num(s.id),
    shipment_number: String(s.shipment_number ?? ''),
    route_code: String(s.route_code ?? ''),
    customer_id: num(s.customer_id),
    customer_name:
      (customer?.name as string | undefined) ||
      usersById.get(num(s.customer_id))?.company_name ||
      usersById.get(num(s.customer_id))?.name ||
      '',
    carrier_id: num(s.carrier_id),
    mode: s.mode as TransportMode,
    vehicle_ref: String(s.vehicle_ref ?? ''),
    origin_location_id: num(s.origin_location_id),
    midpoint_location_id:
      s.midpoint_location_id == null ? null : num(s.midpoint_location_id),
    destination_location_id: num(s.destination_location_id),
    cargo_type: String(s.cargo_type ?? ''),
    total_weight_kg: num(s.total_weight_kg),
    total_volume_cbm: num(s.total_volume_cbm),
    expected_departure: toIso(String(s.expected_departure ?? '')),
    expected_arrival: toIso(String(s.expected_arrival ?? '')),
    estimated_arrival: toIso(String(s.estimated_arrival ?? '')),
    actual_arrival: s.actual_arrival ? toIso(String(s.actual_arrival)) : null,
    status: s.status as ShipmentStatus,
    created_at: toIso(String(s.created_at ?? '')),
    updated_at: toIso(String(s.updated_at ?? '')),
  };
  base.scenario_group = classifyShipmentScenarioGroup(base, locationsById);
  return base;
}

const NOTIFICATION_TYPE_MAP: Record<string, NotificationItem['type']> = {
  STATUS_UPDATE: 'STATUS_CHANGED',
  DELAY_ALERT: 'DELAY_DETECTED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  DELAY_DETECTED: 'DELAY_DETECTED',
  EXCEPTION_OPENED: 'EXCEPTION_OPENED',
  EXCEPTION_RESOLVED: 'EXCEPTION_RESOLVED',
};

export function mapNotification(n: Record<string, unknown>): NotificationItem {
  return {
    id: num(n.id),
    user_id: n.user_id == null ? null : num(n.user_id),
    shipment_id: num(n.shipment_id),
    shipment_number: String(n.shipment_number ?? ''),
    type: NOTIFICATION_TYPE_MAP[String(n.type)] || 'STATUS_CHANGED',
    title: String(n.title ?? ''),
    message: String(n.message ?? ''),
    is_read: Boolean(n.is_read),
    created_at: toIso(String(n.created_at ?? '')),
  };
}

export function mapAuditLog(
  l: Record<string, unknown>,
  usersById: Map<number, User>,
): AuditLogEntry {
  const actor = l.actor as Record<string, unknown> | undefined;
  const actorId = num(l.actor_user_id);
  return {
    id: num(l.id),
    actor_user_id: actorId,
    actor_name:
      (actor?.name as string | undefined) ||
      usersById.get(actorId)?.name ||
      `User #${actorId}`,
    actor_role:
      (actor?.role as UserRole | undefined) ||
      usersById.get(actorId)?.role ||
      UserRole.OPERATOR,
    action: String(l.action ?? ''),
    entity_type: (l.entity_type ?? 'Shipment') as AuditLogEntry['entity_type'],
    entity_id: String(l.entity_id ?? ''),
    summary: String(l.summary ?? ''),
    old_values: null,
    new_values: null,
    created_at: toIso(String(l.created_at ?? '')),
  };
}

export function mapEtaEvaluation(api: Record<string, unknown> | undefined): EtaEvaluationResult | null {
  if (!api) return null;
  return {
    is_delayed: Boolean(api.is_delayed),
    exceeds_group_threshold: Boolean(api.exceeds_group_threshold),
    delay_hours: num(api.delay_hours),
    delay_minutes: Math.round(num(api.delay_hours) * 60),
    severity: (api.severity as SeverityLevel) ?? SeverityLevel.NONE,
    expected_arrival: '',
    estimated_arrival: '',
    group_threshold_hours: num(api.threshold_hours, 12),
    reason: String(api.explanation ?? ''),
  };
}

interface Paged<T> {
  data: T[];
  meta?: { total_pages?: number; total?: number };
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const first = await apiFetch<Paged<T>>(`${path}?per_page=100`);
  const items = [...(first.data || [])];
  const totalPages = first.meta?.total_pages ?? 1;
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        apiFetch<Paged<T>>(`${path}?per_page=100&page=${i + 2}`),
      ),
    );
    for (const page of rest) items.push(...(page.data || []));
  }
  return items;
}

export interface LoadedData {
  carriers: Carrier[];
  locations: Location[];
  shipments: Shipment[];
  shipmentItems: ShipmentItem[];
  trackingEvents: import('../types/cargotrace').TrackingEvent[];
  exceptions: ShipmentException[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  settings: GroupConfigSettings | null;
}

declare global {
  interface Window {
    __CARGOTRACE_LARAVEL_BOOT__?: {
      groupConfig?: {
        group_name?: string;
        primary_route_corridor?: string;
        delay_threshold_hours?: number;
        main_exception_focus?: string;
        primary_kpi?: string;
      };
    };
  }
}

function settingsFromBoot(): GroupConfigSettings | null {
  const boot = typeof window !== 'undefined' ? window.__CARGOTRACE_LARAVEL_BOOT__ : undefined;
  const cfg = boot?.groupConfig;
  if (!cfg) return null;
  const base = GROUP_SCENARIO_PRESETS.GROUP_A;
  return {
    ...base,
    group_name: cfg.group_name || base.group_name,
    primary_route_focus: cfg.primary_route_corridor || base.primary_route_focus,
    delay_threshold_hours: cfg.delay_threshold_hours ?? base.delay_threshold_hours,
    main_exception_focus:
      (cfg.main_exception_focus as GroupConfigSettings['main_exception_focus']) ||
      base.main_exception_focus,
    group_kpi_label: cfg.primary_kpi || base.group_kpi_label,
  };
}

export async function loadAllData(
  currentUser: User,
  usersById: Map<number, User>,
): Promise<LoadedData> {
  const [carrierRows, locationRows, shipmentRows, notificationRows] = await Promise.all([
    apiFetch<{ data: Record<string, unknown>[] }>('/api/carriers').then((r) => r.data || []),
    apiFetch<{ data: Record<string, unknown>[] }>('/api/locations').then((r) => r.data || []),
    fetchAllPages<Record<string, unknown>>('/api/shipments'),
    apiFetch<Paged<Record<string, unknown>>>('/api/notifications?per_page=50').then((r) => r.data || []),
  ]);

  const carriers = carrierRows.map(mapCarrier);
  const locations = locationRows.map(mapLocation);
  const locationsById = new Map(locations.map((l) => [l.id, l]));

  // Per-shipment details carry items + tracking timeline + exceptions.
  const detailResults = await Promise.allSettled(
    shipmentRows.map((row) =>
      apiFetch<{ data: Record<string, unknown> }>(`/api/shipments/${num(row.id)}`),
    ),
  );
  const shipments: Shipment[] = [];
  const shipmentItems: ShipmentItem[] = [];
  const trackingEvents: import('../types/cargotrace').TrackingEvent[] = [];
  const exceptions: ShipmentException[] = [];
  for (const result of detailResults) {
    if (result.status !== 'fulfilled') continue;
    const s = result.value.data as Record<string, unknown>;
    const mapped = mapShipment(s, locationsById, usersById);
    shipments.push(mapped);
    for (const item of (s.items as Record<string, unknown>[] | undefined) || []) {
      shipmentItems.push(mapShipmentItem(item));
    }
    for (const ev of (s.tracking_events as Record<string, unknown>[] | undefined) || []) {
      trackingEvents.push(mapTrackingEvent(ev, usersById).event);
    }
    for (const ex of (s.exceptions as Record<string, unknown>[] | undefined) || []) {
      exceptions.push(mapException(ex, usersById, mapped.shipment_number));
    }
  }
  // Keep the list order the UI expects (newest expected arrival first).
  shipments.sort(
    (a, b) =>
      new Date(b.expected_arrival).getTime() - new Date(a.expected_arrival).getTime(),
  );

  let auditLogs: AuditLogEntry[] = [];
  if (currentUser.role === UserRole.ADMIN) {
    try {
      const auditRows = await apiFetch<Paged<Record<string, unknown>>>(
        '/api/audit-logs?per_page=25',
      ).then((r) => r.data || []);
      auditLogs = auditRows.map((row) => mapAuditLog(row, usersById));
    } catch {
      auditLogs = [];
    }
  }

  return {
    carriers,
    locations,
    shipments,
    shipmentItems,
    trackingEvents,
    exceptions,
    notifications: notificationRows.map(mapNotification),
    auditLogs,
    settings: settingsFromBoot(),
  };
}

export async function fetchShipmentDetail(
  id: number,
  locationsById: Map<number, Location>,
  usersById: Map<number, User>,
): Promise<{
  shipment: Shipment;
  items: ShipmentItem[];
  trackingEvents: import('../types/cargotrace').TrackingEvent[];
  exceptions: ShipmentException[];
  etaEvaluation: EtaEvaluationResult | null;
}> {
  const { data } = await apiFetch<{ data: Record<string, unknown> }>(`/api/shipments/${id}`);
  const shipment = mapShipment(data, locationsById, usersById);
  return {
    shipment,
    items: ((data.items as Record<string, unknown>[]) || []).map(mapShipmentItem),
    trackingEvents: ((data.tracking_events as Record<string, unknown>[]) || []).map(
      (ev) => mapTrackingEvent(ev, usersById).event,
    ),
    exceptions: ((data.exceptions as Record<string, unknown>[]) || []).map((ex) =>
      mapException(ex, usersById, shipment.shipment_number),
    ),
    etaEvaluation: mapEtaEvaluation(data.eta_evaluation as Record<string, unknown> | undefined),
  };
}

export async function login(
  email: string,
  password: string,
): Promise<{ user: User; token: string }> {
  const body = await apiFetch<{ access_token?: string; token?: string; user: Record<string, unknown> }>(
    '/api/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
  const token = body.access_token || body.token || '';
  const user = mapUser(body.user);
  setAuthToken(token);
  return { user, token };
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/api/logout', { method: 'POST' });
  } catch {
    // Token may already be revoked; logout is best-effort.
  }
  setAuthToken(null);
  clearStoredAuth();
}

export interface CreateShipmentPayload {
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
}

export async function createShipment(
  payload: CreateShipmentPayload,
  locationsById: Map<number, Location>,
  usersById: Map<number, User>,
): Promise<Shipment> {
  const body = await apiFetch<{ data: Record<string, unknown> }>('/api/shipments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapShipment(body.data, locationsById, usersById);
}

export async function updateShipment(
  id: number,
  patch: Record<string, unknown>,
  locationsById: Map<number, Location>,
  usersById: Map<number, User>,
): Promise<Shipment> {
  const body = await apiFetch<{ data: Record<string, unknown> }>(`/api/shipments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return mapShipment(body.data, locationsById, usersById);
}

export async function deleteShipment(id: number): Promise<void> {
  await apiFetch(`/api/shipments/${id}`, { method: 'DELETE' });
}

export interface AddTrackingEventPayload {
  event_type: ModeEventType;
  status_after: ShipmentStatus | null;
  event_timestamp: string;
  location_id: number | null;
  location_name: string;
  latitude: number;
  longitude: number;
  description: string;
}

export async function addTrackingEvent(
  shipmentId: number,
  payload: AddTrackingEventPayload,
  usersById: Map<number, User>,
): Promise<{ event: import('../types/cargotrace').TrackingEvent; shipmentStatus?: string }> {
  const body = await apiFetch<{ data: Record<string, unknown>; shipment_status?: string }>(
    `/api/shipments/${shipmentId}/tracking`,
    {
      method: 'POST',
      body: JSON.stringify({
        event_code: payload.event_type,
        resulting_status: payload.status_after,
        occurred_at: payload.event_timestamp,
        location_id: payload.location_id,
        location_name: payload.location_name,
        latitude: payload.latitude,
        longitude: payload.longitude,
        description: payload.description,
        is_exception: payload.event_type === 'EXCEPTION_REPORTED',
      }),
    },
  );
  return {
    event: mapTrackingEvent(body.data, usersById).event,
    shipmentStatus: body.shipment_status,
  };
}

export interface ReportExceptionPayload {
  exception_type: string;
  severity: SeverityLevel;
  title: string;
  description: string;
}

export async function reportException(
  shipmentId: number,
  payload: ReportExceptionPayload,
  usersById: Map<number, User>,
): Promise<ShipmentException> {
  const body = await apiFetch<{ data: Record<string, unknown> }>(
    `/api/shipments/${shipmentId}/exceptions`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
  return mapException(body.data, usersById);
}

export async function resolveException(
  id: number,
  notes: string,
  usersById: Map<number, User>,
): Promise<ShipmentException> {
  const body = await apiFetch<{ data: Record<string, unknown> }>(`/api/exceptions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'RESOLVED', resolution_notes: notes }),
  });
  return mapException(body.data, usersById);
}

export async function createLocation(payload: {
  code: string;
  name: string;
  city: string;
  country: string;
  type: string;
  latitude: number;
  longitude: number;
}): Promise<Location> {
  const body = await apiFetch<{ data: Record<string, unknown> }>('/api/locations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapLocation(body.data);
}

export async function createCarrier(payload: {
  code: string;
  name: string;
  mode: TransportMode;
  contact_email?: string;
  fleet_summary: string;
}): Promise<Carrier> {
  const body = await apiFetch<{ data: Record<string, unknown> }>('/api/carriers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapCarrier(body.data);
}

export async function fetchLocations(): Promise<Location[]> {
  const body = await apiFetch<{ data: Record<string, unknown>[] }>('/api/locations');
  return (body.data || []).map(mapLocation);
}

export async function fetchNotifications(usersById: Map<number, User>): Promise<NotificationItem[]> {
  void usersById;
  const body = await apiFetch<Paged<Record<string, unknown>>>('/api/notifications?per_page=50');
  return (body.data || []).map(mapNotification);
}

export async function fetchAuditLogs(usersById: Map<number, User>): Promise<AuditLogEntry[]> {
  const body = await apiFetch<Paged<Record<string, unknown>>>('/api/audit-logs?per_page=25');
  return (body.data || []).map((row) => mapAuditLog(row, usersById));
}

export async function markNotificationRead(id: number): Promise<void> {
  await apiFetch(`/api/notifications/${id}`, { method: 'PATCH' });
}

export async function markAllNotificationsRead(): Promise<number> {
  const body = await apiFetch<{ updated?: number }>('/api/notifications/mark-all-read', {
    method: 'POST',
  });
  return body.updated ?? 0;
}
