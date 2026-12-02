using SmartHospital.Domain.Entities;

namespace SmartHospital.Application.Patients;

/// <summary>Persistence operations that explicitly bypass the Patient soft-delete filter for archive management.</summary>
public interface IPatientArchiveWriteService
{
    Task<Patient?> GetArchivedForUpdateAsync(Guid patientId, CancellationToken cancellationToken);
    Task RecordEventAsync(Guid patientId, Guid actorId, string action, CancellationToken cancellationToken);
}
