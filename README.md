# SiteInspect — Offline-First Site Inspection & RFI Management Platform

**SiteInspect** is a full-stack highway and civil infrastructure inspection platform designed for **field engineers operating in zero-signal zones** and **site-office contractors** raising and tracking Requests for Inspection (RFIs).

It connects three TypeScript applications backed by a single **MongoDB Atlas + Mongoose** database:
- **`mobile/`** — Native Android/iOS Engineer App (`React Native` + `Expo SDK 58`) with on-device resized JPEG disk storage, GPS proximity verification, crash-safe drafts, persistent offline queue, and foreground + WorkManager background sync.
- **`contractor-web/`** — Responsive Desktop & Mobile Web Portal (`React 19` + `Vite 8` + `Tailwind CSS v4`) for raising RFIs, uploading prep photos, inspecting engineer feedback/audit logs, and correcting/resubmitting rejections.
- **`backend/`** — Shared REST API (`Node.js` + `Express` + `TypeScript` + `Mongoose`) with JWT/RBAC auth, idempotent sync, conflict resolution, working-day SLA tracking, persistent `MediaAsset` photo storage, and an immutable `AuditLog`.

---

## 1. Live Links, Demo Accounts & Android APK

| Resource | Details |
|---|---|
| **Contractor Web Portal (Vercel)** | https://site-inspection-app-drab.vercel.app |
| **Backend API Health (Render)** | https://site-inspection-app-3gsm.onrender.com/api/health |
| **Android APK (EAS `preview`)** | [Download Android APK (EAS Build)](https://expo.dev/accounts/justdoitagain/projects/site-inspect-mobile/builds/b22eade8-3c57-46d8-b9a6-9a0cff7e8de3) — Package `com.rowdic.siteinspection` |

### Seeded Test Accounts (`npm run seed`)

| Portal | Email | Password | Role | Code |
|---|---|---|---|---|
| **Contractor Web** | `ops@abccontractors.com` | `Contractor@2026` | `contractor` | `CTR-048` |
| **Engineer Mobile App** | `rahul.sharma@rowdic.com` | `Inspect#2024` | `engineer` | `QA-9810` |

> Seeding (`backend/src/scripts/seed.ts`) inserts 2 users, 3 holidays (`2026-01-26`, `2026-08-15`, `2026-10-02`), 4 sample RFIs (`RFI-2026-001`, `RFI-2026-0418`, `RFI-2026-0417`, `RFI-2026-0416`), and a `SEED_INITIALIZED` audit entry.

---

## 2. Core Features

### Engineer Mobile App (`mobile/`)
- **100% Offline-First Capture & Persistence:**
  - Works in **Airplane Mode / zero cellular signal** using locally cached RFIs (`@siteinspect/cached_rfis`) and offline resume sign-in for previously authenticated engineers (while rejecting invalid credentials with explicit `401` handling when online).
  - Auto-saves inspection progress (notes, GPS fix, local photos) on every change to `@siteinspect/draft_<rfiId>`.
  - Compresses and resizes photos to `1280px` JPEG (`0.78` quality via `expo-image-manipulator`) and **awaits** native `File.copy()` into sandboxed `Paths.document/site-photos/<clientPhotoId>.jpg`, verifying non-zero file size on disk before cleaning up temporary cache files.
- **Duplicate-Safe & Reboot-Safe Sync:**
  - Queues completed inspection decisions (`Approved` / `Rejected`) in persistent `AsyncStorage` (`@siteinspect/sync_queue`) with stable unique `clientInspectionId` and per-photo `clientPhotoId` keys.
  - Survives **app force-close and phone reboot**, automatically syncing via foreground reconnect detection (`Network.addNetworkStateListener` across Wi-Fi & cellular transitions with a `2500ms` post-reconnect retry + `AppState` active listener), an in-flight sync mutex (`syncPromiseRef`), manual **Sync Center**, and Android WorkManager headless background fetch (`SITEINSPECT_BACKGROUND_SYNC_TASK` with `stopOnTerminate: false`, `startOnBoot: true`).
  - Deletes synced local JPEG files and drafts post-upload (`cleanupSyncedPhotos`) to protect **2 GB RAM / low-storage field devices** (`getDetailedStorageUsage` live meter).
- **Field Ergonomics & Native Android Polish:**
  - **9 Screens:** `Splash`, `SignIn`, `Dashboard`, `MyRFIs`, `RFIDetails`, `InspectionForm`, `InspectionDecision`, `SyncCenter`, `Profile`.
  - Tap-to-zoom full-screen photo previews, **Corridor Vector & GPS Verification** (`> 200 m` deviation enforcement), `expo-speech` voice note readout & keyboard dictation support, custom launcher icon & `expo-splash-screen`, and `useSafeAreaInsets().bottom` bottom tab bar spacing above Android system navigation bars.
  - Release build optimizations via `expo-build-properties` (`enableMinifyInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`, `crunchPngs`, `armeabi-v7a` + `arm64-v8a` ABIs).

### Contractor Web Portal (`contractor-web/`)
- **Full Desktop & Mobile Browser Support:**
  - **6 Pages:** `LoginPage`, `DashboardPage`, `CreateRFIPage`, `MyRFIsPage`, `RFIDetailsPage`, `ProfilePage`.
  - Desktop sortable/filterable RFI tables (`hidden md:block`) paired with **mobile-optimized card views (`md:hidden`)**, 2×2 KPI grids, compact mobile headers, mobile-safe notification popover, 2-column photo galleries, and `overflow-x: clip`.
- **RFI Creation, Tracking & Resubmission:**
  - Multi-section RFI builder with automatic chainage length math (`2+000` → `2+500` = `500 m`), browser geolocation target GPS picker, and drag-and-drop photo uploads stored persistently in MongoDB.
  - Visual **Inspection Status Timeline**, photo lightbox modal, **Audit Trail History modal**, **Engineer Feedback** panel showing **Conflict Resolution**, **GPS Out-of-Range**, and **Honest Times** flags, plus **Correct & Resubmit** workflow (enforcing the 2-resubmission cap).

### Shared Backend (`backend/`)
- Role-based JWT REST API separating contractor operations (`POST/PUT /api/rfis`, `resubmit`) from field engineer operations (`lock`, `/api/sync/inspections`, photo uploads).
- Persistent image media storage in MongoDB (`MediaAsset`) served via `GET /api/media/:id` so photos survive ephemeral cloud container restarts (e.g., Render).
- Immutable `AuditLog` protected by Mongoose `pre` hooks blocking all updates and deletes.

---

## 3. Repository Structure

```text
site-inspection-app/
├── .github/workflows/ci-cd.yml   # GitHub Actions CI/CD (tests, builds, deploy hooks, EAS APK)
├── docker-compose.yml            # One-command local stack (MongoDB + Backend + Web)
├── package.json                  # Root `npm start` (concurrently) & `npm test`
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   └── src/
│       ├── app.ts                # Express app, CORS, JSON limit (15mb), routes
│       ├── server.ts             # MongoDB connect + auto-seed if empty DB
│       ├── middleware/auth.ts    # JWT signing (7d) & RBAC guards
│       ├── models/               # User, RFI, Inspection, MediaAsset, AuditLog, Holiday
│       ├── routes/               # authRoutes, rfiRoutes, syncRoutes, auditRoutes
│       ├── services/             # domainRules, auditService, pushService
│       ├── scripts/seed.ts       # Seed script (users, holidays, 4 sample RFIs)
│       └── tests/backend.test.ts # Vitest + Supertest + mongodb-memory-server suite
├── mobile/
│   ├── App.tsx                   # Navigation stacks, SafeAreaProvider, tabs, notifications
│   ├── app.json                  # Expo SDK 58 config, permissions, splash, build properties
│   ├── eas.json                  # EAS preview APK & production profiles
│   └── src/
│       ├── context/              # InspectionContext (offline queue, sync mutex, connectivity)
│       ├── navigation/           # RootStack & MainTab ParamLists
│       ├── screens/              # 9 engineer mobile screens
│       ├── services/             # offlineStore, api, backgroundSync, notifications
│       ├── data/                 # Shared types & mock fallback structures
│       └── theme/                # Colors, spacing, radius tokens
└── contractor-web/
    ├── Dockerfile
    ├── vercel.json
    └── src/
        ├── App.tsx               # Routes & 15s focus-aware RFI refresh
        ├── components/           # PortalLayout (sidebar, mobile drawer, notification bell)
        ├── pages/                # 6 responsive contractor pages
        └── services/api.ts       # REST & multipart upload client
```

---

## 4. Architecture Overview

```mermaid
flowchart LR
  Mobile["Engineer Mobile App\nReact Native + Expo SDK 58\nFileSystem + AsyncStorage Queue"]
  Web["Contractor Web Portal\nReact + Vite + Tailwind v4\nDesktop & Mobile Responsive"]
  API["Backend API\nNode.js + Express + TypeScript\nJWT Auth, Idempotent Sync, Domain Rules"]
  DB[("MongoDB Atlas + Mongoose\nUser, RFI, Inspection,\nMediaAsset, AuditLog, Holiday")]

  Mobile -- "HTTPS REST + Multipart UploadAsync" --> API
  Web -- "HTTPS REST + Multipart Photos" --> API
  API --> DB
```

- **Why React Native + Expo Native Build (not PWA):** Needed reliable on-device JPEG file storage (`expo-file-system`), image resizing (`expo-image-manipulator`), native camera/GPS permissions, and WorkManager background fetch after force-close/reboot.
- **Why MongoDB `MediaAsset` Binary Storage:** Avoids image loss on stateless/ephemeral hosts while enabling seamless future migration to S3/R2 behind the same `/api/media/:id` route.
- **Why Pure Domain Logic (`domainRules.ts`):** Isolates Haversine GPS distance, working-day deadlines, honest-time flags, resubmission caps, and conflict rules into unit-testable TypeScript functions.

---

## 5. Data Model (MongoDB + Mongoose)

| Model | File | Key Fields & Constraints |
|---|---|---|
| **`User`** | [User.ts](backend/src/models/User.ts) | `name`, `email` *(unique, lowercase)*, `passwordHash` (`bcryptjs`), `role` (`contractor \| engineer \| admin`), `code` *(unique)*, `companyName`, `phone`, `address`, `pushToken` |
| **`RFI`** | [RFI.ts](backend/src/models/RFI.ts) | `rfiCode` *(unique, indexed)*, `projectName`, `packageName`, `contractorId`, `assignedEngineerId`, `chainageFrom`, `chainageTo`, `lengthMetres`, `layer`, `description`, `remarks`, `status` (`Draft \| Submitted \| Inspected \| Approved \| Rejected`), `version` *(optimistic concurrency)*, `lockedForContractorEdit`, `resubmissionCount`, `closedPermanently`, `targetLat`, `targetLng`, `contractorPhotos[]`, `submittedAt`, `deadlineAt`, `inspectedAt`, `decisionAt`, `activeInspectionId` |
| **`Inspection`** | [Inspection.ts](backend/src/models/Inspection.ts) | `clientInspectionId` *(unique index — idempotency key)*, `rfiId` *(indexed)*, `rfiCode`, `inspectorId`, `rfiVersionAtInspection`, `notes`, `decision` (`Approved \| Rejected`), `rejectionReason`, `gps` (`lat`, `lng`, `accuracyMeters`, `distanceFromTargetMeters`, `outOfBoundsFlag`, `deviationReason`), `deviceCapturedAt`, `serverReceivedAt`, `clockSuspiciousFlag`, `clockSkewMinutes`, `lateSyncFlag`, `syncDelayHours`, `conflictDetected`, `conflictResolution`, `photos[]` (`clientPhotoId`, `filename`, `url`, `chainageTag`, `label`, `sizeBytes`) |
| **`MediaAsset`** | [MediaAsset.ts](backend/src/models/MediaAsset.ts) | `filename`, `contentType`, `sizeBytes`, `data` (`Buffer`), `createdAt` |
| **`AuditLog`** | [AuditLog.ts](backend/src/models/AuditLog.ts) | `entityType` (`RFI \| Inspection \| Photo \| User`), `entityId`, `rfiId`, `rfiCode`, `actorId`, `actorName`, `actorRole`, `action`, `field`, `oldValue`, `newValue`, `metadata`, `createdAt` *(immutable; Mongoose `pre` hooks block `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, `findOneAndDelete`)* |
| **`Holiday`** | [Holiday.ts](backend/src/models/Holiday.ts) | `date` (`YYYY-MM-DD`, *unique*), `name` |

---

## 6. Key REST API Endpoints

- **Auth & Profile (`/api/auth`):** `POST /login`, `GET /me`, `PATCH /profile` *(updates phone, address, and `pushToken`)*, `POST /change-password`
- **RFIs (`/api/rfis`):** `GET /`, `GET /:id`, `POST /` *(create Draft or Submitted)*, `PUT /:id` *(409 if locked)*, `POST /:id/submit`, `POST /:id/resubmit`, `POST /:id/lock`, `POST /:id/photos` *(multipart `photo` saved to `MediaAsset`)*
- **Offline Sync (`/api/sync`):** `POST /inspections` *(idempotent on `clientInspectionId`)*, `POST /inspections/:inspectionId/photos` *(idempotent on `clientPhotoId`)*, `GET /status`
- **Audit, Media, Holidays & Dashboards (`/api`):** `GET /media/:id`, `GET /audit` *(read-only)*, `GET /holidays`, `POST /holidays`, `GET /dashboard/contractor`, `GET /dashboard/engineer`

---

## 7. Domain Rules, Variants & Security

1. **RFI Status Lifecycle & Contractor Lock:**
   - `Draft → Submitted → Inspected → Approved | Rejected`.
   - Contractors can edit only in `Draft` or `Submitted` when `lockedForContractorEdit === false`. Locking or syncing an inspection locks edits (`409 Conflict`).
2. **Variant A — Conflict Resolution (Rejection Always Wins):**
   - If two offline engineers submit conflicting decisions, **`Rejected` always overrides `Approved`** regardless of arrival order (`REJECTION_WINS_OVER_APPROVAL` / `REJECTION_PRESERVED`).
   - If the contractor edited the RFI while the engineer was offline (`clientRfiVersion < currentRfiVersion`), the server records `CONFLICT_RESOLVED` in `AuditLog`, sets `conflictDetected = true`, and alerts the engineer.
3. **Variant B — GPS Proximity Check (`200 m` Rule):**
   - Server evaluates Haversine distance against `targetLat`/`targetLng`. Distances `> 200 m` set `outOfBoundsFlag = true` and reject sync (`400`) unless a `deviationReason` is supplied.
4. **Variant C — Working-Day Overdue Deadline:**
   - On submission, `calculateWorkingDayDeadline` counts **2 working days (`48` working hours)** ahead while skipping **Sundays** and database `Holiday` dates.
5. **Variant D — Resubmission Limit (Max 2):**
   - Rejected RFIs can be corrected and resubmitted at most **2 times** (`resubmissionCount < 2`). A 3rd rejection sets `closedPermanently = true`.
6. **Honest Timestamps:**
   - Records `deviceCapturedAt` alongside `serverReceivedAt`. Flags `clockSuspiciousFlag = true` if device time is `> 5 minutes` ahead of server time, and `lateSyncFlag = true` if synced `> 24 hours` after field capture.
7. **Security:** `bcryptjs` password hashing, `7d` JWTs via `Authorization: Bearer`, strict role middleware (`requireRole`), and Mongoose pre-hook audit immutability.

---

## 8. How to Run Locally

### Prerequisites
- **Node.js** 18+ and **npm** (or **Docker Desktop** for one-command Docker start)
- **MongoDB Atlas** URI or local MongoDB (`mongodb://127.0.0.1:27017/site_inspection`)

### Option A: One-Command Docker Compose
```powershell
docker compose up --build
```
- Backend API: `http://localhost:4000/api/health`
- Contractor Web Portal: `http://localhost:5173`

### Option B: Manual Local Setup
1. **Backend (`backend/`)**
   ```powershell
   cd backend
   copy .env.example .env   # Configure MONGODB_URI and JWT_SECRET
   npm install
   npm run seed             # Seeds users, holidays, and 4 starter RFIs
   npm run dev              # Starts API on http://localhost:4000
   ```
2. **Contractor Web (`contractor-web/`)**
   ```powershell
   cd contractor-web
   # Optional: set VITE_API_URL=http://localhost:4000/api in .env
   npm install
   npm run dev              # Starts Vite dev server on http://localhost:5173
   ```
   *(Or run both Backend + Web together from the repo root with `npm start`.)*
3. **Engineer Mobile App (`mobile/`)**
   ```powershell
   cd mobile
   npm install
   # Optional: copy .env.example to .env and set EXPO_PUBLIC_API_URL
   npx expo start
   ```
4. **Build Standalone Android APK (`mobile/`)**
   ```powershell
   cd mobile
   eas build -p android --profile preview
   ```

---

## 9. Verification & Tests

### Automated Checks
- **Backend Integration Suite (`backend/`):**
  ```powershell
  cd backend
  npm run build
  npm test
  ```
  Runs **4 Vitest + Supertest + `mongodb-memory-server` tests** covering:
  1. RFI lifecycle (`Draft → Submitted → Rejected → Resubmit max twice → Locked after inspection`).
  2. Duplicate-safe sync (retrying inspection + 3 multipart photos creates **1 `Inspection` and 3 `MediaAsset` photos**).
  3. Conflict resolution (Rejection always wins regardless of arrival order + contractor offline edit detection).
  4. Honest timestamps (`>24h` late sync & future device clock flags), `200 m` GPS rule, Sunday/Holiday deadline exclusion, and immutable `AuditLog`.
- **Contractor Web Build & Lint (`contractor-web/`):**
  ```powershell
  cd contractor-web
  npm run lint             # oxlint (0 errors)
  npm run build            # tsc -b && vite build
  ```
- **Mobile TypeScript & Expo Health (`mobile/`):**
  ```powershell
  cd mobile
  npx tsc --noEmit
  npx expo config --type public
  npx expo-doctor          # Advisory SDK/dependency checks
  ```

### CI/CD Pipeline (GitHub Actions)
- Configured in [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) across every push/PR to `main`, `v*` tag, or manual `workflow_dispatch`:
  1. **`backend-ci`:** Runs `npm ci`, `npm run build`, and `npm test` (`vitest` + `mongodb-memory-server`).
  2. **`web-ci`:** Runs `npm ci`, `npm run lint` (`oxlint`), and `npm run build` (`vite build`).
  3. **`mobile-ci`:** Runs `npm ci`, `npx tsc --noEmit`, `npx expo config --type public`, and advisory `npx expo-doctor` (`continue-on-error: true`).
  4. **`deploy-backend-and-web` (`main` pushes):** Triggers optional `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL` GitHub secrets after `backend-ci` and `web-ci` succeed.
  5. **`build-android-apk` (`v*` tags or manual trigger):** Queues an EAS Android `preview` APK build (`eas build -p android --profile preview --non-interactive --no-wait`) using `EXPO_TOKEN`.

### Manual Offline Resilience Checklist (Hard Requirement)
1. Sign in on the Android APK while online so assigned RFIs cache locally.
2. Enable **Airplane Mode**.
3. Open an RFI → **Start Site Inspection** → capture **3 site photos** → add notes & GPS → **Proceed to Inspection Decision** → approve/reject (`Decision Stored Locally`).
4. **Force-close** the app and **restart the phone**.
5. Disable Airplane Mode (Wi-Fi or Mobile Data) and open **SiteInspect** (or allow WorkManager background sync).
6. Verify in Contractor Web / MongoDB: **exactly 1 `Inspection` and 3 uploaded photos**, with zero missing images or duplicates.

---

## 10. Assumptions & Engineering Tradeoffs

- **Default Engineer Assignment:** RFIs created from `contractor-web` without an explicit engineer assignment automatically assign to the seeded field engineer (`User.findOne({ role: 'engineer' })`) for streamlined single-inspector field workflows.
- **Image Storage Adapter:** Storing images in MongoDB `MediaAsset` guarantees durability across stateless cloud deployments (Render) without external S3 setup; moving to object storage later only requires swapping the write/read adapter behind `/api/media/:id`.
- **Push Notifications:** In-app conflict notices and local device notifications (`expo-notifications`) work directly inside the standalone APK; remote server-to-phone FCM push requires supplying `google-services.json` and FCM credentials in EAS.
- **Android Background Sync Cadence:** Android WorkManager enforces a `15-minute` minimum interval on periodic background fetch tasks and OEM battery savers may defer wakeups after manual force-stop; opening the app triggers immediate foreground reconnect sync as a fast path.
