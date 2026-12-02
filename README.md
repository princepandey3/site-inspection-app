# SiteInspect — Offline-First Site Inspection & RFI Management Platform

SiteInspect is a full-stack highway & civil construction inspection platform built for field engineers working in zero-signal zones and office contractors managing Requests for Inspection (RFIs).

It consists of three applications sharing one **MongoDB Atlas + Mongoose** backend:
- **`backend/`** — Express + TypeScript + Mongoose REST API (JWT auth, idempotent sync, conflict resolution, working-day overdue calculation, immutable audit log, Expo push notifications)
- **`mobile/`** — React Native (Expo SDK 58 + TypeScript) engineer app with on-device file storage, photo resizing, GPS verification, persistent offline queue, and WorkManager/background sync
- **`contractor-web/`** — Vite + React + TypeScript + Tailwind CSS v4 contractor web portal for creating, editing, uploading photos, and tracking/resubmitting RFIs

---

## 1. Repository Structure

```text
site-inspection-app/
├── docker-compose.yml        # One-command start (MongoDB + Backend + Web)
├── package.json              # Root `npm start` & `npm test` scripts
├── backend/                  # Express + TypeScript + Mongoose REST API
│   ├── Dockerfile
│   ├── src/
│   │   ├── models/           # User, RFI, Inspection, AuditLog, Holiday
│   │   ├── routes/           # authRoutes, rfiRoutes, syncRoutes, auditRoutes
│   │   ├── services/         # domainRules, auditService, pushService
│   │   ├── middleware/       # JWT auth & role guards
│   │   ├── scripts/seed.ts   # Database seeder (users, holidays, sample RFIs)
│   │   └── tests/            # Vitest + Supertest + mongodb-memory-server suite
│   ├── .env.example
│   └── package.json
├── mobile/                   # Expo React Native Engineer App
│   ├── src/
│   │   ├── context/          # InspectionContext (offline queue, auto-sync, AppState)
│   │   ├── services/         # offlineStore, api, backgroundSync, notifications
│   │   ├── screens/          # Splash, SignIn, Dashboard, MyRFIs, RFIDetails,
│   │   │                     # InspectionForm, InspectionDecision, SyncCenter, Profile
│   │   └── navigation/
│   ├── app.json
│   ├── eas.json
│   └── .env.example
└── contractor-web/           # Vite + React Contractor Portal
    ├── Dockerfile
    ├── src/
    │   ├── pages/            # Login, Dashboard, CreateRFI, MyRFIs, RFIDetails, Profile
    │   ├── components/       # PortalLayout
    │   └── services/api.ts
    └── package.json
```

---

## 2. Architecture & Why We Chose This Stack

```mermaid
flowchart LR
  Mobile["Mobile App (React Native + Expo)\nOffline File Storage + Sync Queue"] -->|HTTPS / REST + Multipart Photos| API["Backend API (Node.js + Express + TS)\nIdempotent Sync, Conflicts, Audit"]
  Web["Contractor Web Portal (React + Vite)\nRFI Creation, Edits & Resubmissions"] -->|HTTPS / REST| API
  API --> DB[("MongoDB Atlas + Mongoose\nRFI, Inspection, AuditLog, Holiday, User")]
  API --> Uploads["Local / Volume Photo Storage"]
```

- **React Native (Expo SDK 58 + TypeScript)**: Compiles to a real native Android APK / iOS build (not a PWA), gives direct access to camera (`expo-image-picker`), image resizing (`expo-image-manipulator`), device file storage (`expo-file-system`), GPS (`expo-location`), network state (`expo-network`), and headless background sync (`expo-background-fetch` + `expo-task-manager`).
- **React + Vite + Tailwind CSS (Contractor Web)**: Fast, lightweight office portal with strict TypeScript types and instant table filtering/detail views.
- **Node.js + Express + TypeScript**: Shares TypeScript domain logic cleanly across all three apps, handles multipart photo uploads (`multer`), and runs fast in-memory integration tests (`vitest` + `supertest`).
- **MongoDB Atlas + Mongoose**: Flexible document model fits nested photo metadata, dynamic `AuditLog` snapshots (`oldValue`/`newValue`), and unique `clientInspectionId` indexes for duplicate-safe offline sync.

---

## 3. How to Run the Project

### Live Hosted Links
- **Contractor Web Portal (Vercel)**: https://site-inspection-app-drab.vercel.app
- **Backend API (Render)**: https://site-inspection-app-3gsm.onrender.com (`https://site-inspection-app-3gsm.onrender.com/api/health`)

### One-Command Start (Recommended for Evaluators)
- **Option A — Docker Compose** (starts MongoDB, Backend API with auto-seeded sample data, and Contractor Web Portal):
  ```powershell
  docker compose up --build
  ```
  - Backend API: `http://localhost:4000/api/health`
  - Contractor Web Portal: `http://localhost:5173`
- **Option B — Local Node (`npm start` from root)** (requires `backend/.env` configured for MongoDB Atlas or local MongoDB; auto-seeds if empty):
  ```powershell
  npm start
  ```

### Prerequisites (Manual / Mobile Development)
- **Node.js** 18+ and **npm**
- **MongoDB Atlas** cluster (or local MongoDB)
- **Expo Go** / **Android Studio Emulator** / **EAS CLI** (for mobile testing or APK build)

### Step 1: Backend (`backend/`)
1. Configure `backend/.env` (use `backend/.env.example` as reference):
   ```env
   PORT=4000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/site_inspection?retryWrites=true&w=majority
   JWT_SECRET=change-this-to-a-long-random-secret
   UPLOAD_DIR=uploads
   ```
2. Install dependencies, seed sample data, and start the dev server:
   ```powershell
   cd d:\site-inspection-app\backend
   npm install
   npm run seed
   npm run dev
   ```
   - Health check: `http://localhost:4000/api/health`

### Step 2: Contractor Web Portal (`contractor-web/`)
1. *(Optional)* Create `contractor-web/.env` if your backend is not on `localhost:4000`:
   ```env
   VITE_API_URL=http://localhost:4000/api
   ```
2. Install dependencies and start Vite:
   ```powershell
   cd d:\site-inspection-app\contractor-web
   npm install
   npm run dev
   ```
   - Open the printed local URL (typically `http://localhost:5173`).

### Step 3: Engineer Mobile App (`mobile/`)
1. Install dependencies:
   ```powershell
   cd d:\site-inspection-app\mobile
   npm install
   ```
2. Configure backend URL for a **physical phone** (create `mobile/.env` from `mobile/.env.example`):
   ```env
   EXPO_PUBLIC_API_URL=http://<YOUR_PC_LAN_IP>:4000/api
   ```
   *(For USB-connected Android testing with `adb reverse tcp:4000 tcp:4000`, `http://localhost:4000/api` works directly. For standalone APKs, deploy `backend/` over HTTPS and set `EXPO_PUBLIC_API_URL` to your deployed `https://.../api` URL before building.)*
3. Run in development:
   ```powershell
   npx expo start
   ```
4. Build standalone Android APK (via EAS):
   ```powershell
   npx eas build -p android --profile preview
   ```

---

## 4. Seeded Test Credentials

| Portal | Email | Password | Role |
|---|---|---|---|
| **Contractor Web** | `ops@abccontractors.com` | `Contractor@2026` | `contractor` |
| **Mobile App** | `rahul.sharma@rowdic.com` | `Inspect#2024` | `engineer` |

---

## 5. Data Models (MongoDB + Mongoose)

### `User` (`backend/src/models/User.ts`)
- `name`, `email` (unique), `passwordHash` (bcryptjs), `role` (`contractor` | `engineer` | `admin`), `code` (e.g. `ENG-1024`, `CTR-2041`)
- `companyName`, `phone`, `address`, `pushToken` (Expo push token)

### `RFI` (`backend/src/models/RFI.ts`)
- `rfiCode` (unique, e.g. `RFI-2026-0419`), `projectName`, `packageName`
- `contractorId`, `contractorName`, `contractorCode`, `assignedEngineerId`, `assignedEngineerName`
- `chainageFrom`, `chainageTo`, `lengthMetres`, `layer`, `description`, `remarks`
- `targetLat`, `targetLng` (site coordinates for 200 m proximity check)
- `status` (`Draft` | `Submitted` | `Inspected` | `Approved` | `Rejected`), `version` (optimistic concurrency counter)
- `lockedForContractorEdit` (boolean), `resubmissionCount` (number), `closedPermanently` (boolean)
- `submittedAt`, `deadlineAt`, `inspectedAt`, `decisionAt`, `activeInspectionId`
- `contractorPhotos[]` (`clientPhotoId`, `filename`, `url`, `caption`, `chainageTag`, `sizeBytes`, `uploadedAt`)

### `Inspection` (`backend/src/models/Inspection.ts`)
- `clientInspectionId` (unique index for idempotent sync), `rfiId`, `rfiCode`, `inspectorId`, `inspectorName`
- `rfiVersionAtInspection`, `notes`, `decision` (`Approved` | `Rejected`), `rejectionReason`
- `gps`: `{ lat, lng, accuracyMeters, distanceFromTargetMeters, outOfBoundsFlag, deviationReason }`
- `deviceCapturedAt`, `serverReceivedAt`, `clockSuspiciousFlag`, `clockSkewMinutes`, `lateSyncFlag`, `syncDelayHours`
- `conflictDetected`, `conflictResolution`
- `photos[]` (`clientPhotoId`, `filename`, `url`, `chainageTag`, `label`, `sizeBytes`, `capturedAt`, `uploadedAt`)

### `AuditLog` (`backend/src/models/AuditLog.ts`)
- `entityType` (`RFI` | `Inspection` | `Photo`), `entityId`, `rfiId`, `rfiCode`
- `actorId`, `actorName`, `actorRole`, `action`, `field`, `oldValue`, `newValue`, `metadata`, `createdAt`
- Mongoose pre-hooks reject `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, and `deleteMany` to enforce immutability.

### `Holiday` (`backend/src/models/Holiday.ts`)
- `date` (`YYYY-MM-DD`, unique), `name` — used by working-day deadline calculation.

---

## 6. Key REST API Endpoints

- `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile` (also saves `pushToken`), `POST /api/auth/change-password`
- `GET /api/rfis`, `GET /api/rfis/:id`, `POST /api/rfis`, `PUT /api/rfis/:id`, `POST /api/rfis/:id/submit`, `POST /api/rfis/:id/lock`, `POST /api/rfis/:id/photos`
- `POST /api/sync/inspections` (idempotent on `clientInspectionId`), `POST /api/sync/inspections/:inspectionId/photos` (idempotent on `clientPhotoId`), `GET /api/sync/status`
- `GET /api/audit` (read-only immutable audit log), `GET /api/holidays`, `POST /api/holidays`, `GET /api/dashboard/contractor`, `GET /api/dashboard/engineer`

---

## 7. Implemented Domain Rules, Variants & Assumptions

1. **Status Flow & Contractor Lock**:
   - `Draft → Submitted → Inspected → Approved | Rejected`.
   - Contractors can edit an RFI (`PUT /api/rfis/:id`) only while it is `Draft` or `Submitted` and `lockedForContractorEdit` is `false`. Once an engineer locks or inspects it, edits return `409 Conflict`.
2. **Duplicate-Safe Offline Sync**:
   - Mobile persists queued inspections in `AsyncStorage` and compressed photos (`1280px` JPEG 85%) as real files in `Paths.document/site-photos`.
   - `POST /api/sync/inspections` deduplicates on `clientInspectionId`, and `POST /api/sync/inspections/:inspectionId/photos` deduplicates on `clientPhotoId`. Retrying mid-upload or after force-close/restart never creates duplicate inspections or duplicate photos.
3. **Conflict Resolution (Variant A — Rejection Always Wins)**:
   - If two engineers act offline on the same RFI, **Rejection always overrides Approval**, regardless of arrival order.
   - If the contractor edited the RFI (`rfi.version > clientRfiVersion`) while the engineer was offline, the server flags `conflictDetected = true` and records `CONFLICT_RESOLVED` in `AuditLog`.
4. **GPS Proximity (Variant B — 200 m Rule)**:
   - Haversine distance is checked against `targetLat` / `targetLng`. Distances > 200 m require a mandatory `deviationReason` and flag `outOfBoundsFlag = true`.
5. **Working-Day Overdue Deadline (Variant C)**:
   - Submission sets `deadlineAt` to 2 working days ahead, skipping **Sundays** and dates stored in the `Holiday` collection.
6. **Resubmission Limit (Variant D)**:
   - A rejected RFI can be corrected and resubmitted at most **twice** (`resubmissionCount < 2`). A 3rd rejection sets `closedPermanently = true`.
7. **Honest Timestamps**:
   - Stores both `deviceCapturedAt` and `serverReceivedAt`. Flags `clockSuspiciousFlag = true` if the device clock is > 5 minutes ahead of server time, and `lateSyncFlag = true` if synced > 24 hours after capture.
8. **Assumptions & Operational Notes**:
   - New RFIs created on `contractor-web` auto-assign to the seeded engineer (`User.findOne({ role: 'engineer' })`) if no specific engineer is selected.
   - Uploaded photo files are stored on the backend server disk under `UPLOAD_DIR` (`uploads/`). For production cloud hosts with ephemeral disks, mount a persistent volume or swap `multer` storage to object storage (e.g., S3).
   - Headless background sync (`expo-background-fetch` + `expo-task-manager`) and push notifications (`expo-notifications`) require a native/EAS build (`npx eas build`) to run outside Expo Go.

---

## 8. Verification & Tests

- **Backend Integration Tests (`d:\site-inspection-app\backend`)**:
  ```powershell
  npm run build
  npm test
  ```
  Runs 4 Vitest + Supertest suites against `mongodb-memory-server` covering status flow & resubmission limits, duplicate-safe sync with 3 photos, Rejection-wins conflict resolution, honest timestamps, 200 m GPS flag, working-day deadlines, and immutable `AuditLog`.
- **Contractor Web Build (`d:\site-inspection-app\contractor-web`)**:
  ```powershell
  npm run build
  ```
- **Mobile TypeScript Check (`d:\site-inspection-app\mobile`)**:
  ```powershell
  npx tsc --noEmit
  ```
