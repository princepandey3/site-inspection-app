# SiteInspect Backend (MongoDB Atlas + Mongoose)

Shared REST API for both the **Mobile Engineer App (`mobile/`)** and the **Contractor Web Portal (`contractor-web/`)**.

## Setup

1. Configure MongoDB Atlas in `.env`:
   ```env
   PORT=4000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/site_inspection?retryWrites=true&w=majority
   JWT_SECRET=your-secret-key
   UPLOAD_DIR=uploads
   ```
2. Seed sample contractor, engineer, holidays, and RFIs:
   ```bash
   npm run seed
   ```
   - Contractor login: `ops@abccontractors.com` / `Contractor@2026`
   - Engineer login: `rahul.sharma@rowdic.com` / `Inspect#2024`
3. Start development server:
   ```bash
   npm run dev
   ```
4. Run tests:
   ```bash
   npm test
   ```

## Documented Domain Rules

- **Status Flow**: `Draft → Submitted → Inspected → Approved | Rejected`. Contractors can edit an RFI while it is `Draft` or `Submitted` until an engineer starts inspection (`lockedForContractorEdit = true`).
- **Maximum Resubmissions (Variant D)**: A rejected RFI can be corrected and resubmitted at most twice (`resubmissionCount < 2`). The third rejection sets `closedPermanently = true`.
- **Conflict Rule (Variant A + Concurrent Contractor Edit)**:
  1. When two engineers act offline on the same RFI, **Rejection always wins over Approval**, regardless of arrival order.
  2. When a contractor edited an RFI (`rfi.version > clientRfiVersion`) while an engineer was offline, the server detects the version mismatch, flags `conflictDetected = true`, and logs `CONFLICT_RESOLVED` in the immutable audit trail.
- **Duplicate-Safe Idempotent Sync**:
  - `POST /api/sync/inspections` uses a unique `clientInspectionId` index so retrying after network drops or app restarts never creates a second inspection (`deduplicated: true`).
  - `POST /api/sync/inspections/:inspectionId/photos` deduplicates by `clientPhotoId` so retrying photo uploads never creates duplicate photos.
- **Honest Times**: Both `deviceCapturedAt` and `serverReceivedAt` are stored. `clockSuspiciousFlag` is set if the phone clock is >5 minutes ahead of server time; `lateSyncFlag` is set if synced >24 hours after capture.
- **GPS Proximity (Variant B)**: Inspections >200 m from target RFI coordinates require a `deviationReason` and are flagged `outOfBoundsFlag = true`.
- **Overdue Working Days (Variant C)**: Deadlines count 2 working days, skipping Sundays and dates stored in the `Holiday` collection.
- **Immutable Audit Trail**: `AuditLog` blocks all updates and deletes via Mongoose pre-hooks and exposes read-only `GET /api/audit`.
