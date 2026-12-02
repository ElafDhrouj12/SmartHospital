# Smart Hospital — Phase 1: Staff & Department Management

**Status:** Implemented and tested locally on Elaf, November 18, 2026.
**Solution:** `SmartHospital.Backend`
**Frontend:** `SmartHospital.Frontend`
**Stack:** .NET 8, ASP.NET Core Identity, EF Core 8, SQL Server Express, MediatR CQRS, React, TypeScript, Vite.

## Purpose and scope

Phase 1 establishes the shared organizational information needed before building Emergency Triage, Doctor Scheduling and Outpatient Appointments. It **does not** implement physician availability, triage, appointments, clinical encounters, admission, or scheduling exceptions.

The existing four staff roles remain `Admin`, `Receptionist`, `Doctor`, and `Nurse`. The Admin manages accounts, roles, departments and clinical profiles. All authenticated staff can read the department and clinician directories; non-Admins cannot mutate these resources. The patient registry and its Admin-only archive/restore permissions are unchanged.

## Data model and migration

EF Core migration `Phase1StaffDepartmentsProfiles` creates four tables:

| Table | Main fields | Relationship |
| --- | --- | --- |
| `Departments` | `Id`, `Name`, `Description`, `IsActive`, `RowVersion`, BaseEntity timestamps | Unique active name |
| `Doctors` | `Id`, `UserId`, `Specialty`, `IsActive`, `RowVersion` | FK to `AspNetUsers`; one active doctor profile per user |
| `Nurses` | `Id`, `UserId`, `DepartmentId?`, `IsActive`, `RowVersion` | FK to `AspNetUsers`, optional FK to `Departments`; one active nurse profile per user |
| `DoctorDepartments` | `Id`, `DoctorId`, `DepartmentId`, BaseEntity timestamps | Many-to-many doctor/dept membership, unique active pair |

All four entities inherit `BaseEntity` and use soft-delete query filters, but **Phase 1 does not expose generic delete operations**. Relationships use restrictive delete behavior to preserve linked records. Department/Doctor/Nurse edits use SQL Server `RowVersion` optimistic concurrency; the user interface supplies the current base64 row version. DoctorDepartment membership is soft-deleted when unassigned.

**Identity is the source of truth for staff full name, email, login credentials and role.** Doctor and Nurse profile tables do not duplicate these fields. This prevents inconsistent identities when editing staff accounts.

## CQRS and infrastructure

- Application contracts, Commands, Queries, MediatR handlers and FluentValidation validators: `SmartHospital.Application/Staff`
- EF Core implementation, Identity integration and mapping/projections: `SmartHospital.Infrastructure/Identity/StaffDirectoryService.*.cs`
- Entity configurations: `SmartHospital.Infrastructure/Persistence/Configurations/StaffDirectoryConfigurations.cs`
- API endpoints: `SmartHospital.API/Controllers/{StaffAccounts,Departments,Doctors,Nurses}Controller.cs`
- One DbContext is scoped to a request; the established `IUnitOfWork` abstraction owns handler-defined transactions.
- Multi-step Identity actions (account creation, role change, password reset) execute in explicitly defined transactions.
- Unique constraints, concurrency exceptions and server-side role authorization protect concurrent writes.
- Duplicate records return HTTP 409. Invalid business transitions return HTTP 400; authorization failures return HTTP 401/403.

## API endpoints

All routes use JSON, except empty-body assignment operations. The `GET` endpoints require authentication; `GET /api/staff` and all mutations require Admin privileges.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/staff?search=...` | Search staff accounts (Admin) |
| POST | `/api/staff` | Create a staff account with one role (Admin) |
| PUT | `/api/staff/{id}` | Update staff name and active status (Admin) |
| PUT | `/api/staff/{id}/role` | Change account role if no linked clinical profile (Admin) |
| POST | `/api/staff/{id}/reset-password` | Assign a new password (Admin) |
| GET | `/api/departments` | List departments (all staff) |
| POST | `/api/departments` | Create department (Admin) |
| PUT | `/api/departments/{id}` | Edit/enable/disable department (Admin) |
| GET | `/api/doctors` | List doctors and their departments (all staff) |
| POST | `/api/doctors` | Create a doctor profile linked to an active Doctor account (Admin) |
| PUT | `/api/doctors/{id}` | Update specialty and active status (Admin) |
| POST | `/api/doctors/{id}/departments/{departmentId}` | Assign an active doctor to an active department (Admin) |
| DELETE | `/api/doctors/{id}/departments/{departmentId}` | Retire a doctor department membership (Admin) |
| GET | `/api/nurses` | List nurse profiles (all staff) |
| POST | `/api/nurses` | Create a nurse profile linked to an active Nurse account (Admin) |
| PUT | `/api/nurses/{id}` | Update nurse department and active status (Admin) |

## React UI

The sidebar exposes the following routes:

- `/staff` — Admin-only Staff Accounts. Create accounts, edit names/active status, change role, reset passwords.
- `/departments` — Department directory. Admin can create/edit/activate/deactivate.
- `/doctors` — Doctor profiles. Admin can link a Doctor-role account, edit specialty, assign/remove departments.
- `/nurses` — Nurse profiles. Admin can link a Nurse-role account, select/update department.
- All four views support Arabic RTL and English LTR through `staffTranslations.ts`.

Staff accounts must be created with the correct clinical role **before** creating the corresponding Doctor or Nurse profile. Demo development accounts already exist but are **not automatically clinical profiles**.

## Business rules and security

1. Only Admin may create or modify accounts, profiles, departments or doctor-department memberships.
2. Doctor and Nurse profiles require active accounts with the matching Identity role.
3. Duplicate active profile per user, duplicate department name and duplicate active DoctorDepartment membership are rejected.
4. Inactive departments reject new doctor assignments or new nurse department assignments; historical membership remains intact.
5. Deactivating one's own Admin account is prohibited, and at least one active Admin account must remain.
6. Changing the role of an account with an existing clinical profile is blocked until the profile lifecycle is addressed.
7. Admin-only archiving/restoring of patients continues unchanged.
8. JWTs are validated against the user's current active state and Identity security stamp at each API request. Staff deactivation and role changes invalidate the affected account's token.
9. A clinician's *profile* active status and the Identity account active status are distinct. **Future scheduling and emergency assignment code must check both.**

## Local verification

From `SmartHospital.Backend`:

```powershell
dotnet build SmartHospital.slnx --no-restore
dotnet test SmartHospital.slnx --no-build
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-phase1-directory.ps1
```

From `SmartHospital.Frontend`:

```powershell
npm.cmd run build
npm.cmd run lint
npx.cmd playwright test tests/e2e/phase1.spec.ts
npm.cmd run test:e2e
```

QA scripts create only fictional temporary staff/departments and remove them after verification. The 14 existing patient records were not changed by Phase 1.

## Follow-on dependencies

**Phase 2:** Doctor weekly schedules, on-duty availability and exceptions for holidays/leave. Schedule edits must account for existing appointments once that module is implemented.

**Phase 3:** EmergencyCase, initial TriageAssessment, VitalSigns, priority changes/reassessment history, untriaged/triaged waiting queues, emergency clinician assignment.

**Phase 4:** Outpatient Appointment booking, reasons/symptoms, active department/doctor eligibility, overlap prevention, rescheduling.

**Phase 5:** Examination/ClinicalEncounter and clinical decision, referral, admission request or discharge.

Permissions, emergency-duty availability, physician assignment authority, and initial clinical documentation depth will be finalized when the user answers the previously presented four workflow questions. No assumptions about those choices have been implemented in Phase 1.
