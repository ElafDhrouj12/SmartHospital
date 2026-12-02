# Smart Hospital — Unified Archive, Themes, Suite Rooms, and Directory Filters

**Implemented on:** Elaf, 19 November 2026
**Solution:** `SmartHospital.Backend`
**Frontend:** `SmartHospital.Frontend`

## 1. Admin-only Unified Archive

The existing `/archive` URL now opens an archive hub with seven record tabs:

| Tab | Archive representation | Restore action |
| --- | --- | --- |
| Patients | Existing `DeletedAt` soft-delete with archive events | Existing patient unarchive workflow, duplicate safeguards |
| Staff | `AspNetUsers.IsActive = false` and refreshed security stamp | Reactivate staff account, refresh stamp |
| Doctors | Doctor profile `IsActive = false` | Reactivate if linked account is active and still holds Doctor role |
| Nurses | Nurse profile `IsActive = false` | Reactivate if linked account is active and still holds Nurse role |
| Departments | Soft-delete `DeletedAt` | Restore if no duplicate name exists |
| Rooms | Soft-delete `DeletedAt` | Restore after parent department is restored and active |
| Beds | Soft-delete `DeletedAt` | Restore after parent room/department is restored, capacity allows, and label is unique |

The Archive has Table/Card layout controls and search on each category.
Only Admin can access these API endpoints or use archive and restore operations. The REST endpoints are:

```
GET    /api/archive-catalog/{category}
DELETE /api/archive-catalog/{category}/{id}?rowVersion={token}
POST   /api/archive-catalog/{category}/{id}/restore
```

All non-patient actions are enforced by `ArchiveCatalogService`, implemented behind `IArchiveCatalogService`. Staff account archiving/reactivation uses Identity and a single database transaction so the active state and token/security-stamp update are atomic. Room and bed actions check SQL Server RowVersion and prevent deletion of dependent active records.

**Important:** The clinical activity history in `DoctorActivities`, completed examinations, surgical records, and patient medical history must be retained. This release deliberately does **not** expose destructive clinical-history deletion. Future Appointment, Emergency Triage, Admission and Surgery modules are still placeholders and will require their own approved lifecycle and retention rules before they can be placed in the archive.

### Admin deletion actions

- Patients: Archive Profile; Admin only.
- Staff: Archive/Deactivate; Admin only, cannot archive oneself or the last active Admin.
- Doctor/Nurse profiles: Archive/Deactivate; Admin only. Existing patient activity history is retained.
- Departments: Delete (soft-delete), blocked while rooms or clinical assignments exist.
- Rooms: Delete (soft-delete), blocked while active beds exist.
- Beds: Delete (soft-delete), blocked if occupied.
- Inactive or archived records can be restored from the corresponding Archive tab subject to dependency and concurrency checks.

## 2. Themes

There is a light/dark toggle on login and in the authenticated top navigation. Theme choice is saved locally under `smarthospital_theme` and reapplied after refresh and signing out/in, with colors configured in `SmartHospital.Frontend/src/index.css`. Arabic and English remain supported.

## 3. Room suite indicator and facility filtering

The `Rooms` SQL table has a new non-nullable `IsSuite` Boolean. Schema migration:
`AddRoomSuiteAndArchiveCatalog`. The field is surfaced through the API and React room form and is displayed with room capacity and owning department.

- Room cards show department, number of non-deleted beds / capacity, and Suite yes/no.
- Bed cards show the assigned room, department and operational status.
- Room and Bed pages filter by `DepartmentId`, not name, and preserve the existing search controls.
- Rooms reject capacity below current bed count; beds cannot exceed room capacity; occupied beds cannot be removed manually.
- Fictional demo room `DEMO - General Medicine / GM-102` is marked as a suite. This was an intentional one-time update to the existing fictional demo room; no patient or occupied bed was changed.

## 4. Staff role filter

The `/staff` Table/Card directory includes a role selector (All roles, Admin, Doctor, Nurse, Receptionist). The role filter combines with name/email search and preserves Admin-only account management. Passwords remain hashed and are not returned in Archive or Staff responses.

## 5. Tests and data safety

- Backend build: succeeded, 0 errors and 0 warnings.
- Backend unit tests: 25/25 passed.
- Frontend production build and oxlint: passed with 0 lint warnings/errors.
- Full Playwright browser regression suite: 10/10 passed (including patient archive/unarchive and Table/Card).
- Live non-patient archive API assertions: 28 passed, including parent-dependent restore and suite metadata retention.
- Staff / Doctor profile archive API assertions: 12 passed, including password data exposure checks.
- Theme contrast test: verified the actual dark login surface color is not white; returning to light mode restores white surfaces.
- All QA records created by tests were removed from SQL Server afterward.
- Existing patient records (14) were preserved; no data migration changed Patients or patient histories.

Tests can be rerun locally on Elaf with:

```powershell
cd 'SmartHospital.Backend'
dotnet build SmartHospital.slnx --no-restore
dotnet test SmartHospital.slnx --no-build
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-unified-archive.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-archive-staff-profiles.ps1

cd 'SmartHospital.Frontend'
npm.cmd run build
npm.cmd run lint
npm.cmd run test:e2e
```

**Operational caution:** These tests share the local login rate limiter. Do not run browser/API suites concurrently. Administrative deletion is soft-delete/deactivation: use the Archive to restore records, never direct SQL deletion of clinical data.
