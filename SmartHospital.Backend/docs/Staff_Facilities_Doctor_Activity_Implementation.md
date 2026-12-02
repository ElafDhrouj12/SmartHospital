# Staff, Facilities, and Doctor Activity — Implementation Guide

**System:** SmartHospital | **Machine:** Elaf | **Updated:** November 19, 2026
**Backend:** ASP.NET Core Web API (.NET 8), EF Core 8, SQL Server Express, MediatR/CQRS
**Frontend:** React, TypeScript, Vite, React Query, i18next (Arabic RTL / English LTR)

## User-facing features

### Staff (`/staff`)
- Renamed the sidebar label **Staff Accounts** to **Staff** (English); Arabic label is **الموظفون**.
- Admin-only staff directory: full name, email, Identity role, account active status, links to Doctor/Nurse clinical profile details.
- Admin can create a staff account, edit name and active status, change role when permitted, and securely reset a password.
- An eye icon toggles masking **only for the password currently being typed** in login/create/reset forms.
- Existing passwords are **not retrievable**: ASP.NET Core Identity stores password hashes. The directory deliberately never returns password hashes or plaintext passwords.

### Departments (`/departments`)
- Admin-only list and CRUD operations. Deletion performs soft delete and is blocked while active Rooms, DoctorDepartment memberships, or Nurse assignments depend on the Department.
- Changing a Department's active state prevents new assignment and new Room creation when inactive.
- Existing historical relationships are preserved.

### Rooms (`/rooms`)
- Admin-only list/create/edit/soft-delete, backed by `/api/rooms`.
- Each Room belongs to exactly one Department; rooms are unique by `(DepartmentId, Name)` when non-deleted.
- `Capacity` must be between 1 and 30 and may never be below the current non-deleted Bed count.
- Room deletion is blocked unless the Room contains no non-deleted Beds; this preserves referential integrity.
- RowVersion concurrency rejects stale updates and deletes.

### Beds (`/beds`)
- Admin-only list/create/edit/soft-delete, backed by `/api/beds`.
- Each Bed belongs to a Room. `(RoomId, Label)` is unique for non-deleted Beds.
- A Room cannot exceed its capacity. A creation also updates the parent Room RowVersion to serialize concurrent capacity checks.
- Manual Bed statuses: `Available`, `Maintenance`; `Occupied` cannot be entered/removed manually.
- Occupied beds cannot be edited or deleted; the future Admission/Discharge workflow owns occupancy transitions.

### Doctor profile (`/doctors?profile={doctorId}`)
- Admin can open a full existing Doctor profile with name, email, specialty, active state, department memberships and logged clinical activities.
- `DoctorActivities` captures DoctorId, PatientId, ActivityType, Title, Notes, PerformedAt, CreatedAt, RecordedByUserId.
- Each activity must refer to an existing **active registered Patient** and active Doctor; it records Examination, Consultation, Procedure, Surgery or Other.
- The record displays the name of the linked Patient, including archived patients in previously saved history.
- Endpoints under `/api/doctors/{doctorId}/activities` require Admin or the linked Doctor account.
- The UI currently enables an Admin to log a clinical activity in the profile. It is **not automatically generated** by Appointment, Surgery, or Admission modules because those workflows are not implemented yet. Add automatic writes in the appropriate future Command Handlers at the time the clinical work is actually completed.
- No fictional surgeries or patient treatment histories were generated.

## Development seed data

Only in `Development` environment, `DevelopmentFacilitySeeder.SeedAsync` is invoked at API startup:
- Four departments prefixed `DEMO -`: Emergency, General Medicine, Surgery, Pediatrics.
- Six rooms: ER-01, ER-02, GM-101, GM-102, SUR-201, PED-301.
- Sixteen beds: 15 Available, 1 Maintenance.
- No simulated occupied beds or fabricated clinical activities.
- Seeder checks existing entities including soft-deleted rows before inserting; it does not recreate manually deleted DEMO inventory.
- Never enable this seeder in Production; review and remove demo records before deploying with real patient/bed data.

## Architecture

- Domain entities: `SmartHospital.Domain/Entities/{Room,Bed,DoctorActivity}.cs`.
- Fluent API and indexes: `SmartHospital.Infrastructure/Persistence/Configurations/HospitalFacilitiesConfigurations.cs`.
- CQRS commands, queries, validators, DTOs, read/write interfaces: `SmartHospital.Application/Facilities`.
- EF Core implementations: `SmartHospital.Infrastructure/Persistence/HospitalFacilitiesService.cs`.
- Controller routes: `SmartHospital.API/Controllers/HospitalFacilitiesController.cs`.
- Database migration: `FacilityRoomsBedsDoctorActivities`.
- React pages: `SmartHospital.Frontend/src/features/staff/{StaffAccountsPage,DepartmentsPage,FacilitiesPage,CliniciansPage,DoctorProfilePanel,PasswordField}.tsx`.
- Translation bundles: `app/staffTranslations.ts`, `app/facilityTranslations.ts`.
- API wrappers: `features/staff/{staffApi,facilitiesApi}.ts`.

## Permissions

| Function | Admin | Doctor | Nurse | Receptionist |
| --- | --- | --- | --- | --- |
| Staff accounts, roles, passwords | Manage | No | No | No |
| Departments, rooms, beds | Manage | No | No | No |
| Doctor/Nurse directory | Read/manage | Read | Read | Read |
| Doctor activity history | Read/write all | Read/write own linked profile | No | No |
| Patient archive/restore | Manage | No | No | No |

Backend authorizes facility management using `[Authorize(Roles = StaffRoles.Admin)]`; service code independently checks Admin roles. Sensitive clinical history enforces ownership in the application service. Password visibility toggles do not affect backend password storage.

## Verification

On Elaf, November 19, 2026:
- Backend build: **0 errors / 0 warnings**.
- Backend unit tests: **25/25 passed**.
- Frontend TypeScript/Vite build: **passed**.
- Frontend lint: **0 warnings / 0 errors**.
- Full Playwright regression suite: **8/8 passed**, including doctor clinical-history save/display, password eye icon, Arabic RTL and patient archive flow.
- Facilities API regression: **22/22 passed** before final source rebuild. A subsequent immediate rerun after browser tests initially returned HTTP 429 (login rate limiter); do not interpret HTTP 429 as a permissions failure.
- SQL Server state after test cleanup: 14 patients; 4 demo departments; 6 rooms; 16 beds; 0 QA staff, QA departments or QA clinical activities.

## Testing commands

```powershell
cd 'SmartHospital.Backend'
dotnet build SmartHospital.slnx --no-restore
dotnet test SmartHospital.slnx --no-build
powershell -NoProfile -ExecutionPolicy Bypass -File '.\scripts\test-facilities-admin.ps1'

cd 'SmartHospital.Frontend'
npm.cmd run build
npm.cmd run lint
npm.cmd run test:e2e
```

Avoid running browser and API integration tests simultaneously: shared login rate limiting is 6 requests/minute per IP, and the scripts use the same development accounts. Temporary QA data is deleted after tests.

Local URLs while Vite and API processes remain running: `http://127.0.0.1:5173/` and `http://localhost:5128/swagger/index.html`.

## UI consolidation — Table / Card view (November 19, 2026)

- `/patients`, `/archive`, and `/staff` each provide a local **Table / Cards** control; **Table** is the initial presentation, matching the original Patients registry.
- The switch only changes how records are displayed, not their data sources, API authorization, searches, pagination, or details/edit actions. Patient archive stays Admin-only; restoring archived patient records stays Admin-only.
- `/archive` keeps details, archived demographic corrections, restore/unarchive with duplicate detection and confirmation, search and pagination in both layouts.
- `/staff` keeps staff details, name/email/role, active status, role management, password reset and doctor-profile links in both layouts. Existing password hashes and saved passwords remain private and are never sent to the directory.
- A small shared visual control lives in `SmartHospital.Frontend/src/components/RecordViewToggle.tsx`; demo classification helpers are in `components/demoRecords.ts`, with English/Arabic UI labels in `app/recordViewTranslations.ts`.
- A **Demo** badge appears beside fictional patients whose names explicitly start `DEMO -`, and only beside the four seeded development accounts (`admin.demo`, `doctor.demo`, `nurse.demo`, `reception.demo` at `smarthospital.local`). This avoids treating other employees as demos because of their role or email domain.
- These badges are a **presentation-only classification** based on established seed identifiers; no SQL migration, patient updates, role changes or credentials were needed.
- E2E regression checks verify table and card modes, actions in both modes, demo badges, Archive View restoration/editing, Staff passwords, and existing patient registration.
- Verification: `npm.cmd run build` succeeded; `npm.cmd run lint` reported zero warnings/errors; `npm.cmd run test:e2e` passed **8/8**.
