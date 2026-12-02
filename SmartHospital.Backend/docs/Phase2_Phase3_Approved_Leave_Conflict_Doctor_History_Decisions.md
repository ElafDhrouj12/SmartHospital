# Smart Hospital — Approved Leave, Conflict and Emergency History Decisions
**Approved:** 2026-11-21
**Status:** Design decisions only. No code, database migration, backend or frontend behavior has been implemented for these features yet.

## Decision 1 — Approval of Administrator leave
Any hospital employee (Admin, Receptionist, Doctor, Nurse) can submit a leave request from their own employee profile, including leave type, start/end, and reason. An Administrator cannot approve their own leave. Approval/rejection of an Admin's request must be performed by **another active Administrator**. The decision and reviewer identity/timestamp should be persisted.

## Decision 2 — Leave conflicts with expected patient visits
When a leave request is submitted or reviewed, check for the employee's scheduled work. For Doctor leave, calculate overlapping future Scheduled/Confirmed outpatient appointments and assigned emergency duty shifts. Existing appointment and duty information remains unchanged while the request is Pending.

If conflicts exist, create a persistent Admin notification and deliver it via authenticated SignalR. The message should show a conflict summary and links/actions for viewing affected appointments. Admin can:
1. Open affected appointments and reassign each to an eligible alternate Doctor, validating department eligibility, schedule, leave, and time-slot conflicts (using safe server-side authorization and transaction/concurrency checks).
2. Reject the leave request, retaining the existing appointments.
Once all blocking conflicts have been resolved, an authorized Admin who is not the requester may approve the leave. On approval create/update schedule unavailability for the doctor and notify the employee. Rejecting leave keeps appointments and doctor availability unchanged. Pending status is retained until a decision; a warning does **not** silently approve the leave or cancel appointments.

Emergency assignments and work that cannot safely be reassigned must be resolved before approval. There must be no automatic reassignment or cancellation without explicit authorized action. Conflict data must be recalculated at final approval to avoid races. An idempotent transaction should prevent duplicate approvals or simultaneous contradictory decisions.

The appointments feature is planned for Phase 4, so Phase 2 should define conflict hooks and integration contracts without inventing appointment records or falsely claiming conflict-free availability. Until that module exists, the API/UI must transparently communicate that future appointment conflicts are not yet verifiable.

## Decision 3 — Complete emergency doctor involvement history
Store **all** doctor assignments, reassignments/handoffs, examinations, and treatments, with DoctorId, EmergencyCaseId, related PatientId, timestamps and the responsible user. Keep current EmergencyCase.AssignedDoctorId for current assignment, but supplement it with append-only historical involvement events. Preserve previous doctors when a case is transferred; do not conflate *assigned* with *performed treatment*. Admin may see Doctor profile history and drill down to a particular case and patient based on server-side authorization. Clinical history should not be destructively deletable.

This explicitly revises the previously chosen emergency reassignment approach that did not retain a history table. Phase 3 implements the actual case triggers and the Admin emergency notification: persist the emergency case and Admin notification, deliver via SignalR after commit; triage priority is not invented prior to assessment.

## Notification system
Employee LeaveSubmitted -> persistent Admin notification + SignalR event
Admin LeaveApproved/LeaveRejected -> persistent employee notification + SignalR event
EmergencyCaseCreated -> persistent Admin notification + SignalR event, with link to case
ConflictDetected -> persistent Admin notification with links to overlapping appointment(s)
Use authenticated user-specific/group delivery. Notification persistence allows offline users to see alerts later. Avoid patient-sensitive details in notification previews. Real-time transport failure must not roll back completed medical work.

## Architecture and workflow integration
Keep the existing .NET 8 / ASP.NET Core, EF Core 8, SQL Server, MediatR CQRS, Unit of Work, role-based authorization, existing Doctor profile, and React/Arabic/English patterns.
- Phase 2: LeaveRequest, approval workflow, Notification, SignalR, schedule and duty exceptions
- Phase 3: emergency alert, doctor involvement/assignment/handoff history
- Phase 4: appointment list, conflict navigation, transactional doctor reassignment
- Phase 5: clinical examination/treatment events integrated into doctor history

**Not yet approved for implementation by this message.** This file records the user's business decisions only. Full Phase 2 implementation remains subject to explicit authorization and previously presented scheduling choices.
