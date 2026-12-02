# Patient Management — Approved workflows (November 16, 2026)

## Architectural context
- Backend: .NET 8, Clean Architecture, CQRS handlers via MediatR, EF Core 8/SQL Server, Repository + Unit of Work.
- Frontend: React + TypeScript, English and Arabic (RTL/LTR).
- Central authentication: staff Identity, JWT, authorization at API endpoint and command-handler boundary.
- The system remains an educational local-development project; do not use real health records.

## Role permissions currently implemented
| Role | Search/View active patients | Register regular patient | Correct registration details | Register unidentified emergency patient | Archive patient | View archived |
|---|---|---|---|---|---|---|
| Doctor | Yes | Yes | Yes | No | No | No |
| Nurse | Yes | Yes | Yes | Yes | No | No |
| Receptionist | Yes | No | No | No | No | No |
| Admin | Yes | No | Yes | No | Yes | Yes |

**User-approved (current):** Only Admin may archive and unarchive a patient. Doctor, Nurse and Receptionist cannot archive or restore. Archived record browsing/editing remains Admin-only.

## Flows
1. Doctor/Nurse enters a new patient. Validate full name, dates, max lengths. Check possible matches by phone OR full name+date of birth, excluding archived and temporary records. Return HTTP 409 with up to five candidates until staff explicitly confirms registration of a different person.
2. Any of four staff roles may search and view active patient demographic/contact information, without permission to modify it unless Admin/Doctor/Nurse.
3. Admin/Doctor/Nurse corrects patient demographics with SQL Server rowversion concurrency; stale clients receive HTTP 409.
4. Nurse can create a minimal placeholder for an unidentified emergency arrival, with `IsTemporary=true` and unique provisional name. Doctor/Nurse can later complete their identity and clear `IsTemporary`.
5. Only Admin can archive a patient using `DeletedAt`, without physically deleting. Archived records remain available via Admin-only `archived=true` list and `includeArchived=true` detail. Staff who cannot archive cannot request archived records.

## Medical records
**Never create MedicalRecord merely because a nurse or doctor registers a patient.** Per approved workflow the first MedicalRecord is created after the physician examination. Emergency triage/vitals can occur before that. These clinical entities are not implemented in this feature.

## Implemented endpoints
- POST /api/auth/login (anonymous credentials -> JWT)
- GET /api/auth/me (authenticated)
- GET /api/patients (all four staff roles; archived=true restricted to Admin)
- GET /api/patients/{id} (all four staff roles; includeArchived=true Admin only)
- POST /api/patients (Doctor/Nurse; optional confirmPossibleDuplicate)
- GET /api/patients/possible-duplicates (Doctor/Nurse)
- PUT /api/patients/{id} (Admin/Doctor/Nurse; rowVersion, optional completeTemporary/confirmPossibleDuplicate)
- POST /api/patients/temporary (Nurse)
- POST /api/patients/{id}/archive (Admin only; rowVersion)

## Database
- EF migration: ExtendPatientManagement; IsTemporary, UpdatedByUserId, ArchivedByUserId.
- Soft-delete global query filter hides archived patients by default.
- RowVersion enforces optimistic concurrency.
- Existing patient rows preserved by migrations; no real-world patient data used in integration tests.

## Tests and next decisions
- `dotnet test SmartHospital.slnx`
- `powershell -ExecutionPolicy Bypass -File scripts/test-patient-decisions.ps1` against the locally running development API.
- Manual React checklist: doctor/nurse create+edit, receptionist read-only, admin edit active, nurse temporary registration, duplicate review+explicit override, admin-only archive and restore, admin archived-record view, receptionist denied, English and Arabic.
- Future admissions/emergency features **must** add business guards to prevent archiving patients with open emergency cases, active admissions, outstanding requests or upcoming appointments.
- Admin-only unarchive/restore is implemented, including duplicate checks and audit events.
- Potential duplicate check is a warning, not definitive identity matching. Phone numbers can be shared.

## Admin Archive View (implemented)

Only Admin role can access the Archive View React sidebar item or the archived-patient API endpoints.

- GET `/api/archive/patients?search=&page=1&pageSize=10`: search archived profiles.
- GET `/api/archive/patients/{id}`: retrieve one archived profile.
- PUT `/api/archive/patients/{id}`: Admin-only correction of archived demographic/contact information, retaining its archive status.
- POST `/api/archive/patients/{id}/restore`: Admin-only restoration to the active registry. Requires `rowVersion` and supports `confirmPossibleDuplicate` only after staff reviews active-record matches.
- Archive, archived edit, and restore actions are recorded in `PatientArchiveEvents`, including actor and UTC timestamp. The archive audit event table was introduced after some earlier records were archived; historical actions before the migration cannot be reconstructed automatically.
- Archived patient search/details/edit/restore remain unavailable to Doctors, Nurses, and Receptionists; archiving active patients is also restricted to Admin.
- Patient restore clears `DeletedAt`, and the archive event history remains stored separately. Restored patients become visible in the general registry.
- SQL Server optimistic rowversion conflicts return HTTP 409. Admin must refresh after concurrent edits.
- The existing `Patients` table is preserved, and `PatientArchiveEvents` is added with migration `PatientArchiveAuditAndRestore`.

## Fictional sample patient records

The idempotent `scripts/seed-demo-patients.sql` script inserts up to **12 sample registry profiles**. All names begin with `DEMO -`, phone numbers use the example range `202-555-01xx`, and the address is explicitly fictional. No clinical/medical records are added. The script never overwrites or deletes any existing patient; it checks the name+phone pair before inserting.

Execute intentionally only against local development SQL Server:
```powershell
sqlcmd -S '.\SSQL' -d SmartHospitalDevelopmentDb -E -b -f 65001 -i 'scripts\seed-demo-patients.sql'
```

## Verification

- `dotnet test SmartHospital.slnx` — application unit tests.
- `scripts/test-admin-archive.ps1` — live Admin archive/search/edit/restore API test with role-denial checks, optimistic concurrency, and audit verification. Test-only patients and their audit records are removed in `finally`.
- Frontend: `npm run test:e2e` — Microsoft Edge Playwright tests for admin archive workflow, registry sample visibility, staff permissions, and RTL.
- **Development only**: do not use real patient data. Archive operations on active hospital admissions or emergency cases must be guarded when those features exist.

## Consolidated Patient Registry and Archive View (current, November 18, 2026)

- **Patients** (`/patients`) is the only active-patient registry. All staff roles can search and view active demographics; Admin, Doctor and Nurse can edit active patient details. Only Doctor/Nurse can register. Only Admin can archive an active patient.
- **Archive View** (`/archive`) is for Admin only. Admin can search, view, edit archived demographics, and restore/unarchive a record. Patient cards are used for archived records, without a duplicate active-view implementation.
- The duplicate **Active View** sidebar item and separate active-patient UI are removed. The legacy `/active` URL redirects to `/patients` for compatibility.
- Permission enforcement is applied both in the React user interface and at ASP.NET Core controller/command-handler boundaries.
- Archive and restore retain their audit events; optimistic concurrency uses rowversion; restoration warns about potential duplicates.
- No data migration was required, and existing patient rows are not changed by this consolidation.
- Future active admission, emergency case, and appointment business guards must be implemented before clinical deployment.