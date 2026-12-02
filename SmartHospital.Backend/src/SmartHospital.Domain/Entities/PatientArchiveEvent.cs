using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class PatientArchiveEvent : BaseEntity
{
    public Guid PatientId { get; set; }
    public Guid PerformedByUserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}
