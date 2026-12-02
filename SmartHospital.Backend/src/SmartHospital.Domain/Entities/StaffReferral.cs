using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class StaffReferral : BaseEntity
{
    public Guid PatientId { get; set; }
    public Guid AssignedToUserId { get; set; }
    public Guid AssignedByUserId { get; set; }
    public string AssigneeRole { get; set; } = "";
    public string Reason { get; set; } = "";
    public string Status { get; set; } = "Referred";
    public string? TreatmentNotes { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
public sealed class NurseShift : BaseEntity
{
    public string? Notes { get; set; }
    public Guid NurseId { get; set; }
    public Guid? DepartmentId { get; set; }
    public Guid? DoctorId { get; set; }
    public int DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
