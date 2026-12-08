# DND Atlas Worldwide (CargoTrace) – Global Shipment Visibility & Tracking Platform

> **Web Programming 2 Final Project (UAS)**  
> Multimodal Logistics Visibility Platform covering **Sea Freight (`SEA`)**, **Air Freight (`AIR`)**, and **Road Freight (`ROAD`)** built with **Laravel 12**, **PHP 8.3+**, **MySQL 8.0+ (Eloquent ORM)**, **Laravel Sanctum**, **Blade + Tailwind CSS + Vite**, **Leaflet.js / OpenStreetMap**, and **Chart.js**.

---

## Screenshots

![Login page](docs/screenshots/login.png)

![Dashboard after login](docs/screenshots/dashboard.png)

---

## 1. Problem Statement & Project Scope (Brief Slides 3–10)

Global logistics teams and B2B cargo owners frequently suffer from fragmented tracking across ocean vessels, air cargo flights, and overland trucking fleets. **DND Atlas Worldwide (CargoTrace)** solves this by providing a unified, single-source-of-truth operational workspace where:
1. **Logistics Operators & Admins** create multimodal shipments, enforce mode-location compatibility rules, record chronological tracking milestones, manage operational exceptions (`CUSTOMS_HOLD`, `WEATHER_DELAY`, `PORT_CONGESTION`, `DAMAGED`, `MISROUTED`, `DOCUMENTATION_ISSUE`), and monitor corridor performance.
2. **Customers** log in to track their own shipments in real time, inspect deterministic ETA vs. baseline arrival breakdowns, view route progress on OpenStreetMap, and receive instant alerts on status changes or delays—strictly isolated on the server from viewing or modifying other customers' cargo.

---

## 2. Group Configuration Table (Brief Slides 8, 20 & 23)

| Parameter | Configured Value | Where It Lives |
| :--- | :--- | :--- |
| **Group Name** | `Group A — Multimodal Corridor Team` | `config/cargotrace.php` / `.env.example` (`CARGOTRACE_GROUP`) |
| **Primary Route Focus** | `Southeast Asia → Europe & East Asia` | `config/cargotrace.php` / **Preferences → Setting** UI |
| **Delay Threshold Base** | `12 hours` (configurable live without code changes) | `config/cargotrace.php` (`delay_threshold_hours`) & **Setting** page |
| **Main Exception Focus** | `CUSTOMS_HOLD` & `PORT_CONGESTION` | `app/Services/ExceptionService.php` & `database/migrations/` |
| **Group KPI** | `On-Time Delivery Rate (%)` | Top-left KPI Card on **Overview** Dashboard |
| **Multimodal Data Model** | **Option A** (Single-mode per shipment with mode-location & carrier validation) | `app/Services/ShipmentService.php` & `docs/DESIGN_DECISIONS.md` |

---

## 3. Laravel 12 + MySQL 8.0 Layered Architecture (Brief Slides 11–16)

Following **Brief Slide 15 (`Browser → Routes + Middleware → Controllers → Service Layer → Models / Eloquent`)**:

```mermaid
flowchart LR
    Browser["Browser (React + Vite / Blade)"] --> Routes["Routes + Middleware (Sanctum / RBAC)"]
    Routes --> Controllers["Controllers (Web & API)"]
    Controllers --> Services["Service Layer"]
    Services --> Models["Models / Eloquent"]
    Models --> DB[(MySQL 8.0)]
    Services --> Ext["External APIs (Open-Meteo + Nominatim)"]
```

```text
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── DashboardController.php            # Renders Blade view with MySQL Eloquent metrics
│   │   │   └── Api/
│   │   │       ├── AuthController.php             # POST /api/register, /api/login, /api/logout, GET /api/user
│   │   │       ├── ShipmentController.php         # CRUD /api/shipments + server-side filter & pagination
│   │   │       ├── TrackingEventController.php    # GET/POST /api/shipments/{id}/tracking
│   │   │       ├── ExceptionController.php        # GET/POST /api/shipments/{id}/exceptions, PATCH /api/exceptions/{id}
│   │   │       └── MasterDataController.php       # GET/POST /api/carriers, GET/POST/DELETE /api/locations
│   │   └── Middleware/
│   │       └── EnsureRolePermission.php           # Server-side RBAC enforcement (401 / 403)
│   ├── Models/                                    # 9 Mandatory Eloquent ORM Models (Brief Slide 11)
│   │   ├── User.php                               # HasApiTokens (Sanctum), shipments(), notifications()
│   │   ├── Carrier.php                            # shipments() hasMany
│   │   ├── Location.php                           # originShipments(), destinationShipments()
│   │   ├── Shipment.php                           # belongsTo(User, Carrier, Location), hasMany(TrackingEvent, ShipmentItem, ShipmentException)
│   │   ├── ShipmentItem.php                       # belongsTo(Shipment)
│   │   ├── TrackingEvent.php                      # Append-only chronological timeline
│   │   ├── ShipmentException.php                  # Customs hold, weather delay, port congestion
│   │   ├── Notification.php                       # In-app delay & status alerts
│   │   └── AuditLog.php                           # Immutable actor/action/entity trail
│   ├── Policies/
│   │   └── ShipmentPolicy.php                     # Enforces customer ownership isolation on server
│   └── Services/                                  # Business Logic Layer (Brief Slide 15)
│       ├── EtaService.php                         # Deterministic delay hours, LOW/MEDIUM/HIGH severity & threshold
│       ├── ShipmentService.php                    # State transitions (CREATED -> ... -> DELIVERED) & Multimodal rules
│       ├── TrackingService.php                    # Chronological append-only milestone validation & DB::transaction
│       ├── ExceptionService.php                   # Exception lifecycle (OPEN -> INVESTIGATING -> RESOLVED)
│       └── ExternalTelemetryService.php           # Laravel HTTP Client (Open-Meteo Weather & OSM Nominatim)
├── config/
│   ├── database.php                               # MySQL 8.0 InnoDB utf8mb4 connection config
│   └── cargotrace.php                             # Group A threshold & telemetry config
├── database/
│   ├── migrations/
│   │   └── 2026_11_01_000001_create_cargotrace_tables.php  # All 10 MySQL tables with foreign keys & indexes
│   ├── seeders/
│   │   └── DatabaseSeeder.php                     # Seeds users, carriers, locations, 46 shipments, timeline, exceptions
│   └── mysql_schema_and_seed.sql                  # Ready-to-import MySQL 8.0 SQL DDL + seed dump for VPS
├── resources/views/cargotrace/
│   └── app.blade.php                              # Laravel Blade entry point mounting the Vite UI bundle
├── routes/
│   ├── api.php                                    # Sanctum-protected REST API routes (Brief Slide 12)
│   └── web.php                                    # Web route serving DashboardController@index
└── tests/Feature/
    └── CargoTraceApiTest.php                      # PHPUnit feature tests (Auth, RBAC, Lifecycle, ETA rules)
```

---

## 4. Data Model & Entity-Relationship Diagram (Brief Slide 11)

```mermaid
erDiagram
    USERS ||--o{ SHIPMENTS : "is customer of"
    CARRIERS ||--o{ SHIPMENTS : "carries"
    LOCATIONS ||--o{ SHIPMENTS : "origin / midpoint / destination"
    SHIPMENTS ||--o{ SHIPMENT_ITEMS : "contains"
    SHIPMENTS ||--o{ TRACKING_EVENTS : "journey history"
    LOCATIONS |o--o{ TRACKING_EVENTS : "occurs at"
    SHIPMENTS ||--o{ SHIPMENT_EXCEPTIONS : "disruptions"
    SHIPMENTS |o--o{ NOTIFICATIONS : "triggers"
    USERS ||--o{ TRACKING_EVENTS : "records"
    USERS ||--o{ SHIPMENT_EXCEPTIONS : "reports"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ AUDIT_LOGS : "acts in"
```

### Data Dictionary

| Table | Key Columns | Notes |
| :--- | :--- | :--- |
| `users` | `id`, `name`, `email` (unique), `password` (bcrypt), `role` (`ADMIN` / `OPERATOR` / `CUSTOMER`, indexed), `company_name`, `avatar_initials` | Sanctum API tokens live in `personal_access_tokens`; customers are strictly scoped to their own shipments via `ShipmentPolicy` |
| `carriers` | `id`, `code` (unique), `name`, `mode` (`SEA` / `AIR` / `ROAD`, indexed), `contact_email`, `fleet_summary`, `active` | Multimodal Option A: `carrier.mode` must match `shipment.mode` |
| `locations` | `id`, `code` (unique), `name`, `city`, `country`, `type` (`SEAPORT` / `AIRPORT` / `DEPOT`, indexed), `latitude`, `longitude` | WGS84 coordinates (`DECIMAL(10,6)`) with UN/LOCODE, IATA, or depot codes; `type` matches transport mode (`SEA`→`SEAPORT`, `AIR`→`AIRPORT`, `ROAD`→`DEPOT`) |
| `shipments` | `id`, `shipment_number` (unique), `route_code` (indexed), `customer_id` (FK `users`), `carrier_id` (FK `carriers`), `mode`, `vehicle_ref`, `origin_location_id` / `midpoint_location_id` (nullable) / `destination_location_id` (FK `locations`), `cargo_type`, `total_weight_kg`, `total_volume_cbm`, `expected_departure`, `expected_arrival`, `estimated_arrival`, `actual_arrival` (nullable), `status` | Lifecycle `CREATED → BOOKED → PICKED_UP → IN_TRANSIT → DELIVERED` (terminal); composite indexes on `(status, mode)` and `(customer_id, status)`; `midpoint_location_id` supports an optional transit waypoint |
| `shipment_items` | `id`, `shipment_id` (FK `shipments`, cascade), `sku`, `description`, `quantity`, `unit`, `weight_kg`, `volume_cbm`, `hs_code` | Cargo manifest line items per shipment |
| `tracking_events` | `id`, `shipment_id` (FK `shipments`, cascade), `event_code`, `resulting_status`, `occurred_at`, `location_id` (FK `locations`, nullable), `location_name`, `latitude`, `longitude`, `description`, `is_exception`, `recorded_by_user_id` (FK `users`) | Append-only chronological timeline indexed on `(shipment_id, occurred_at)`; `event_code` is validated against mode-specific vocabulary in `TrackingService` |
| `shipment_exceptions` | `id`, `shipment_id` (FK `shipments`, cascade), `exception_type` (`CUSTOMS_HOLD` / `WEATHER_DELAY` / `PORT_CONGESTION` / `DAMAGED` / `MISROUTED` / `DOCUMENTATION_ISSUE`), `severity` (`LOW` / `MEDIUM` / `HIGH`), `status` (`OPEN` / `INVESTIGATING` / `RESOLVED`), `title`, `description`, `detected_at`, `resolved_at` (nullable), `resolution_notes` (nullable), `reported_by_user_id` (FK `users`) | Indexed on `(status, severity)`; `resolved_at` is stamped automatically when transitioned to `RESOLVED` |
| `notifications` | `id`, `user_id` (FK `users`, cascade), `shipment_id` (FK `shipments`, nullable, cascade), `shipment_number` (nullable), `title`, `message`, `type` (`DELAY_ALERT` / `EXCEPTION_OPENED` / `STATUS_UPDATE`), `is_read`, `created_at` | In-app alerts triggered on status transitions, delay alerts, and raised exceptions |
| `audit_logs` | `id`, `actor_user_id` (FK `users`), `action` (indexed), `entity_type`, `entity_id`, `summary`, `created_at` | Immutable actor, action, entity, and summary trail (Admin-only via `GET /api/audit-logs`) |
| `group_settings` | `id`, `group_name`, `primary_route_corridor`, `delay_threshold_hours`, `main_exception_focus`, `primary_kpi` | Runtime scenario config (`delay_threshold_hours` defaults to `12`; mirrors `config/cargotrace.php` and `settings` key-value table in `mysql_schema_and_seed.sql`) |
| `personal_access_tokens` | `id`, `tokenable_type`, `tokenable_id`, `name`, `token` (unique), `abilities`, `last_used_at`, `expires_at` | Laravel Sanctum Bearer tokens backing `/api/*` endpoints |

---

## 5. Login Credentials for Lecturer / Evaluator (`ADMIN`, `OPERATOR`, `CUSTOMER`)

Authentication is handled via the dedicated **Sign In Page**. To inspect Role-Based Access Control (RBAC) and customer data isolation, sign in using any of the following registered accounts (click **Sign out** in the top bar or sidebar to switch roles):

| Role | Email Address | Password | Name & Organization | Access Scope |
| :--- | :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@cargotrace.id` | `password123` | **Rendra Wijaya** — CargoTrace HQ Admin | Full platform access: all shipments, carriers/locations master data, threshold settings, and system audit trail |
| **`OPERATOR`** | `budisiregar@cargotrace.id` | `password123` | **Budiono Siregar** — CargoTrace Operations Desk | Operational access: create shipments, append tracking milestones, and resolve customs/weather exceptions |
| **`OPERATOR`** | `siti.ops@cargotrace.id` | `password123` | **Siti Rahmawati** — CargoTrace Operations Desk | Operational access: Sea & Air corridor dispatch and exception management |
| **`CUSTOMER`** | `ayu@nusantararetail.co.id` | `password123` | **Ayu Lestari** — PT Nusantara Retail | Read-only customer portal scoped strictly to **PT Nusantara Retail** shipments (`user_id = 4`) |
| **`CUSTOMER`** | `h.vanderberg@eurotech-bv.nl` | `password123` | **Hendrik Van Der Berg** — EuroTech Industrial B.V. | Read-only customer portal scoped strictly to **EuroTech Industrial B.V.** shipments (`user_id = 5`) |
| **`CUSTOMER`** | `bambang@indoagro-export.co.id` | `password123` | **Bambang Hartono** — PT IndoAgro Commodities | Read-only customer portal scoped strictly to **PT IndoAgro Commodities** shipments (`user_id = 6`) |

---

## 6. VPS Setup & MySQL 8.0 Deployment Instructions

The live demo runs on a VPS behind nginx on port 80, proxied to the
application server on port 3100 (`dnd-atlas.service`).
Live link: http://16.16.196.20/

### Local Setup on Windows (PowerShell + XAMPP)

The bash commands in Option A do not work unchanged in PowerShell: `mysql` is usually not on `PATH`, and PowerShell does not support the `<` input-redirection operator. Run these equivalents from the project root instead.

1. **One-time setup — make XAMPP's MySQL available** (then open a new PowerShell window):
   ```powershell
   $mysqlBin = "C:\xampp\mysql\bin"
   if (([Environment]::GetEnvironmentVariable("Path","User") -split ';') -notcontains $mysqlBin) {
       [Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User").TrimEnd(';') + ";$mysqlBin", "User")
   }
   ```
   Optionally add a session alias: `Set-Alias mysql "C:\xampp\mysql\bin\mysql.exe"`.

2. **Create the database and import schema + seed data** (XAMPP `root` has an empty password by default):
   ```powershell
   mysql -u root -e "CREATE DATABASE IF NOT EXISTS cargotrace_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   mysql -u root cargotrace_db -e "source database/mysql_schema_and_seed.sql"
   ```
   The second command replaces the bash-only `<` redirection. If `mysql` is still not recognised, use:
   ```powershell
   cmd /c '"C:\xampp\mysql\bin\mysql.exe" -u root cargotrace_db < database\mysql_schema_and_seed.sql'
   ```

3. **Configure `.env` and start the app**:
   ```powershell
   Copy-Item .env.example .env
   # For XAMPP: DB_USERNAME=root, DB_PASSWORD= (empty)
   composer install --optimize-autoloader
   php artisan key:generate
   php artisan serve --host=0.0.0.0 --port=8000
   ```

> **Choose one schema path.** If you imported `database/mysql_schema_and_seed.sql`, do not also run `php artisan migrate --seed` — the tables already exist and migrations will fail. On a fresh empty database, `php artisan migrate --seed` creates the tables and loads the same seed data.

### Option A: Native Laravel 12 + MySQL 8.0 on Ubuntu VPS
1. **Create the MySQL 8.0 database and import schema + seed data**:
   ```bash
   mysql -u root -p -e "CREATE DATABASE cargotrace_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   mysql -u root -p cargotrace_db < database/mysql_schema_and_seed.sql
   ```
   > Already imported the dump? Skip `php artisan migrate --seed` in step 3 — the tables already exist. Use either the SQL dump or migrations, not both.
2. **Configure `.env` with your MySQL credentials**:
   ```bash
   cp .env.example .env
   # Edit DB_HOST=127.0.0.1, DB_DATABASE=cargotrace_db, DB_USERNAME=..., DB_PASSWORD=...
   ```
3. **Install Composer & Node dependencies, run migrations/seeders, and build Vite assets**:
   ```bash
   composer install --optimize-autoloader
   php artisan key:generate
   php artisan migrate --seed
   npm install && npm run build
   ```
4. **Start the server**:
   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   # Or run the unified full-stack server on port 3000:
   npm run start
   ```

### Option B: 1-Command Docker Compose on VPS (MySQL 8.0 + App)
```bash
cp .env.example .env
docker compose up -d --build
```
This automatically provisions a `mysql:8.0` container, imports `database/mysql_schema_and_seed.sql`, and starts the application on port `3000`.

---

## 7. Running Automated Tests (Brief Slide 16 & Slide 22)

- **Laravel PHPUnit Feature Tests (`tests/Feature/CargoTraceApiTest.php`)**:
  ```bash
  php artisan test --filter=CargoTraceApiTest
  ```
- **Service Layer & HTTP Contract Automated Tests**:
  ```bash
  npx --yes tsx --test src/services/cargotrace.test.ts
  ```

---

## 8. Project Documentation & Deliverables (Brief Slide 18)

- **[`docs/DESIGN_SPEC.md`](docs/DESIGN_SPEC.md)**: Visual hierarchy, layout specification, and `#DBF2FC` / `#072D59` / `#FD6E88` color tokens.
- **[`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md)**: Justification for Multimodal Option A, carrier/location compatibility matrix, and mode event vocabularies.
- **[`docs/ERD.md`](docs/ERD.md)**: Mermaid Entity-Relationship Diagram and full Data Dictionary for all 10 MySQL tables.
- **[`docs/CODE_OWNERSHIP.md`](docs/CODE_OWNERSHIP.md)**: Service layer walkthrough, live requirement modification playbook, and lecturer Q&A guide.
- **[`docs/CargoTrace.postman_collection.json`](docs/CargoTrace.postman_collection.json)**: Importable Postman v2.1 collection covering Auth, Shipments, Tracking, Carriers, Locations, and Exceptions APIs.

---

## 9. Credits & Library Attributions (Brief Slides 18 & 20)

- **Framework & ORM**: [Laravel 12](https://laravel.com/) & Eloquent ORM / Laravel Sanctum (MIT License).
- **Map Engine & Tiles**: [Leaflet.js](https://leafletjs.com/) & [MapLibre GL JS](https://maplibre.org/) with map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
- **Geocoding API**: [OpenStreetMap Nominatim](https://nominatim.org/) public geocoding API.
- **Weather Telemetry API**: [Open-Meteo](https://open-meteo.com/) free non-commercial weather forecast API (CC BY 4.0).
- **Charts**: [Chart.js](https://www.chartjs.org/) & `react-chartjs-2` (MIT License).
- **Icons**: [Lucide Icons](https://lucide.dev/) (`lucide-react`, ISC License).
- **Typography**: [Outfit](https://fonts.google.com/specimen/Outfit), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) & [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) via Google Fonts (OFL).
