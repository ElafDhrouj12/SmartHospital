using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class EmergencyCase : BaseEntity
{
    public Guid PatientId { get; set; }
    public Guid DepartmentId { get; set; }
    public Guid? AssignedDoctorId { get; set; }
    public Guid? AssignedNurseUserId { get; set; }
    public Guid? ReferredDepartmentId { get; set; }
    public DateTime? ReassessmentRequestedAtUtc {get;set;}
    public string? ReassessmentReason {get;set;}
    public Guid? ReassessmentNurseUserId {get;set;}
    public string Status { get; set; } = "Waiting";
    public string? ChiefComplaint { get; set; }
    public DateTime ArrivalTimeUtc { get; set; } = DateTime.UtcNow;
    public Guid CreatedByUserId { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
public sealed class TriageAssessment : BaseEntity
{
    public Guid EmergencyCaseId { get; set; }
    public Guid AssessedByUserId { get; set; }
    public DateTime AssessedAtUtc { get; set; } = DateTime.UtcNow;
    public int Priority { get; set; }
    public string? Notes { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
public sealed class VitalSigns : BaseEntity
{
    public Guid TriageAssessmentId { get; set; }
    public int? Pulse { get; set; }
    public int? SystolicBp { get; set; }
    public int? DiastolicBp { get; set; }
    public int? RespiratoryRate { get; set; }
    public decimal? TemperatureC { get; set; }
    public int? OxygenPercent { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
public sealed class EmergencyDoctorEvent : BaseEntity
{
    public Guid EmergencyCaseId { get; set; }
    public Guid DoctorId { get; set; }
    public Guid ActorUserId { get; set; }
    public string EventType { get; set; } = "Assigned";
    public string Summary { get; set; } = "";
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public Guid? DoctorActivityId { get; set; }
}
