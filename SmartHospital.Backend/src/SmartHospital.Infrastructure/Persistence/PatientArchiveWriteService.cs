using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Patients;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class PatientArchiveWriteService(HospitalDbContext db) : IPatientArchiveWriteService
{
    public Task<Patient?> GetArchivedForUpdateAsync(Guid patientId, CancellationToken cancellationToken)
        => db.Patients.IgnoreQueryFilters()
            .FirstOrDefaultAsync(p => p.Id == patientId && p.DeletedAt != null, cancellationToken);

    public async Task RecordEventAsync(Guid patientId, Guid actorId, string action, CancellationToken cancellationToken)
    {
        await db.PatientArchiveEvents.AddAsync(new PatientArchiveEvent
        {
            PatientId = patientId,
            PerformedByUserId = actorId,
            Action = action,
            OccurredAt = DateTime.UtcNow
        }, cancellationToken);
    }
}
