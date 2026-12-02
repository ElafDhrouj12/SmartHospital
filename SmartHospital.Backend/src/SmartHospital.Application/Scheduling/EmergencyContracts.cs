namespace SmartHospital.Application.Scheduling;

public sealed record EmergencyCaseDto(Guid Id,Guid PatientId,string PatientName,Guid DepartmentId,
    string DepartmentName,string Status,string? ChiefComplaint,DateTime ArrivalTimeUtc,
    Guid? AssignedDoctorId,string? AssignedDoctorName,int? LatestPriority,string RowVersion);
public sealed record CreateEmergencyCase(Guid PatientId,Guid DepartmentId,string? ChiefComplaint);
public sealed record AssessTriage(Guid EmergencyCaseId,int Priority,string? Notes,
    int? Pulse,int? SystolicBp,int? DiastolicBp,int? RespiratoryRate,decimal? TemperatureC,int? OxygenPercent);
public sealed record TriageDto(Guid Id,Guid EmergencyCaseId,int Priority,string? Notes,
    DateTime AssessedAtUtc,Guid AssessedByUserId,Guid VitalSignsId);
public sealed record AssignEmergencyDoctor(Guid EmergencyCaseId,Guid DoctorId,string RowVersion);
public sealed record RecordEmergencyActivity(Guid EmergencyCaseId,string ActivityType,string Title,string? Notes);
public sealed record EmergencyDoctorEventDto(Guid Id,Guid EmergencyCaseId,Guid DoctorId,
    string DoctorName,Guid PatientId,string PatientName,string EventType,string Summary,
    DateTime OccurredAtUtc,Guid? DoctorActivityId);
public sealed record UpdateEmergencyStatus(Guid CaseId,string NewStatus,string RowVersion);

public interface IEmergencyService
{
    Task<IReadOnlyList<EmergencyCaseDto>> List(CancellationToken ct);
    Task<EmergencyCaseDto> Get(Guid id,CancellationToken ct);
    Task<EmergencyCaseDto> Create(CreateEmergencyCase request,CancellationToken ct);
    Task<TriageDto> Triage(AssessTriage request,CancellationToken ct);
    Task<IReadOnlyList<TriageDto>> TriageHistory(Guid caseId,CancellationToken ct);
    Task<EmergencyCaseDto> Assign(AssignEmergencyDoctor request,CancellationToken ct);
    Task<EmergencyCaseDto> Status(UpdateEmergencyStatus request,CancellationToken ct);
    Task<EmergencyDoctorEventDto> Activity(RecordEmergencyActivity request,CancellationToken ct);
    Task<IReadOnlyList<EmergencyDoctorEventDto>> CaseHistory(Guid caseId,CancellationToken ct);
    Task<IReadOnlyList<EmergencyDoctorEventDto>> DoctorHistory(Guid doctorId,CancellationToken ct);
}
