# SmartHospital Frontend — Patient Management

React + TypeScript + Vite, light Medical SaaS dashboard (design A), Tailwind CSS, English/Arabic (RTL/LTR).

## Local commands
- Install: `npm install`
- Run: `npm run dev -- --host 127.0.0.1`
- Build: `npm run build`
- Lint: `npm run lint`
- Browser tests with local Edge: `npm run test:e2e`
- Frontend: http://127.0.0.1:5173/
- Backend: http://localhost:5128/
- Configure `VITE_API_BASE_URL` with `.env.local` if the backend address differs.

## Patient feature
- Admin and Receptionist: search/view patients only.
- Doctor and Nurse: search/view/register/update patient demographics.
- Nurse: temporary unidentified-emergency registration. Doctor/Nurse: complete identity.
- Admin only: soft archive and restore patient profiles. Archived-record browsing/editing is Admin-only. Doctor/Nurse cannot archive or unarchive.
- Duplicate patient matches are shown before save; staff must explicitly confirm if the person is different.
- Stale row versions trigger a conflict message, not silent overwriting.
- Clinical `MedicalRecord` is **not** created during patient registration.

The app uses central staff Identity/JWT authentication. Tokens are kept in browser memory and lost on refresh (development-only). This educational project is not ready for real patient data or public deployment.

## Development credentials
Random development-only staff credentials are generated and stored locally on Elaf in the **ignored**
`../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json`
under `DevStaffAccounts`. Do not share or commit this file.

## Testing
`npm run test:e2e` requires the backend and Vite dev server running on the local configured ports,
SQL Server `.\\SSQL`, and Microsoft Edge installed at the path in `playwright.config.ts`.
The tests use fictional records and clean them up automatically. API/role/business workflow tests
live in `../SmartHospital.Backend/scripts/test-patient-decisions.ps1`.

## Admin Archive View

- Admin-only sidebar icon **Archive View** links to `/archive`. Other staff never receive archive API permissions, even if they enter that URL directly.
- Search archived patients by name or phone, view details, edit demographic/contact information without unarchiving, and restore them to the active registry.
- Unarchive prompts for confirmation and warns about possible active duplicate profiles before any override.
- Admin Archive View uses `/api/archive/patients` endpoints and optimistic concurrency `rowVersion`.
- The active registry now includes 12 `DEMO -` fictional patient profiles, seeded via the backend's `scripts/seed-demo-patients.sql`. No fake medical diagnoses or clinical encounters are created.
- Playwright `tests/e2e/archive.spec.ts` exercises the complete workflow and confirms the demo registry is searchable.

## Patient navigation and permissions (current, November 18, 2026)

- **Patients** (`/patients`): the single active-patient screen for all four roles. View/search for all; edit for Admin/Doctor/Nurse; register only for Doctor/Nurse; archive only for Admin.
- **Archive View** (`/archive`): Admin-only archive search, card-based details, archived demographic editing, and unarchive/restore.
- The redundant **Active View** tab and UI were removed; old `/active` links redirect to `/patients`.
- Archive and restore privileges are checked by the API and MediatR handlers, not only by hiding UI controls. Doctor/Nurse/Receptionist cannot archive or unarchive.
- Playwright tests cover active registration/editing, Admin archiving and restoration, authorization boundaries, and the legacy redirect.