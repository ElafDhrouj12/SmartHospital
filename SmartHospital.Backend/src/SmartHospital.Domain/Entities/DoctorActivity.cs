using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

/// <summary>Clinical activity recorded with a real existing patient, never invented from demo content.</summary>
public sealed class DoctorActivity : BaseEntity
{
    public Guid DoctorId { get; set; }
    public Guid PatientId { get; set; }
    public string ActivityType { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateTime PerformedAt { get; set; }
    public Guid RecordedByUserId { get; set; }
}
