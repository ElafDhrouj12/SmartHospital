# SmartHospital Backend

.NET 8 ASP.NET Core Web API using Clean Architecture, MediatR CQRS, EF Core SQL Server, Repository and Unit of Work.

See [Patient Management workflows](docs/PatientManagement.md) for role matrix, API endpoints and feature decisions.

## Running locally
- Run powershell -ExecutionPolicy Bypass -File scripts/generate-dev-config.ps1 from the backend directory to generate a local JWT key and development accounts.
- Build: `dotnet build SmartHospital.slnx`
- Unit tests: `dotnet test SmartHospital.slnx`
- Start API: `dotnet run --project src/SmartHospital.API --launch-profile http`
- Swagger: http://localhost:5128/swagger
- Patient integration tests (when API is running): `powershell -ExecutionPolicy Bypass -File scripts/test-patient-decisions.ps1`
- SQL Server: `.\\SSQL`, database `SmartHospitalDevelopmentDb`.

## Security
- Staff-only Identity accounts (Admin, Receptionist, Doctor, Nurse), JWT 30-minute tokens.
- Development staff credentials are in ignored `src/SmartHospital.API/appsettings.Development.local.json`. No secrets in source.
- Doctor/Nurse can register patients; Admin/Doctor/Nurse can correct active patient details; Nurse can start an unidentified emergency registration.
- All four staff roles can search/view active patients; only Admin can archive and unarchive, and only Admin can review/edit archived records.
- Patient archival is soft delete only. Medical records are created **after** physician examination, not at registration.
- **Local educational project only.** No production readiness or real patient data. Authorization, encrypted HTTPS deployment, audit/compliance, admission dependencies, backups and recovery require future work.

## Admin Archive View and demo records

Admin-only `/api/archive/patients` endpoints support search, view, update and restore of archived profiles. Restore uses rowversion concurrency and checks potential duplicates. Archive actions are captured in `PatientArchiveEvents` and preserved when a patient is restored.

Development data is provided in `scripts/seed-demo-patients.sql`. This idempotently inserts 12 clearly marked fictional patient registrations and does not alter existing patients. Do not use this seed for production or with actual health data.

Run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-admin-archive.ps1` while the backend is running to verify Admin-only access and audit history. See `docs/PatientManagement.md` for the full workflow.
