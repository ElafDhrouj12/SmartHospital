namespace SmartHospital.Application.Scheduling;
public sealed record EmergencyArrival(Guid PatientId,string? ChiefComplaint=null);
public sealed record NursingAssessment(string Condition,int Priority,int? Pulse,int? SystolicBp,int? DiastolicBp,int? RespiratoryRate,decimal? TemperatureC,int? OxygenPercent);
public sealed record EmergencyReferral(Guid DepartmentId,string ClinicalNotes,bool RequiresAdmission,Guid? BedId,DateTime? ExpectedDischargeUtc);
public sealed record EmergencyDischarge(string Notes);
public interface IEmergencyWorkflow
{
 Task<Guid> QueueArrival(Guid patientId,string? complaint,CancellationToken ct);
 Task PublishArrival(Guid caseId,CancellationToken ct);
 Task<object> List(CancellationToken ct);
 Task<object> Tasks(CancellationToken ct);
 Task<object> Referrals(CancellationToken ct);
 Task<object> Claim(Guid id,CancellationToken ct);
 Task<object> Assess(Guid id,NursingAssessment input,CancellationToken ct);
 Task<object> Refer(Guid id,EmergencyReferral input,CancellationToken ct);
 Task<object> Beds(Guid departmentId,CancellationToken ct);
 Task<object> Admissions(bool discharged,CancellationToken ct);
 Task<object> Discharge(Guid id,EmergencyDischarge input,CancellationToken ct);
 Task<object> RequestReassessment(Guid id,ReassessmentInput input,CancellationToken ct);
 Task<object> ClaimReassessment(Guid id,CancellationToken ct);
 Task<object> Assessments(Guid id,CancellationToken ct);
 Task<object> CreateReport(Guid id,ClinicalReportInput input,CancellationToken ct);
 Task<object> Report(Guid id,CancellationToken ct);
 Task<object> AllocateBed(Guid id,AllocateEmergencyBed input,CancellationToken ct);
 Task<object> AddProgress(Guid id,ProgressInput input,CancellationToken ct);
 Task<object> AddConditions(Guid id,ConditionSectionsInput input,CancellationToken ct);
 Task<object> UploadImage(Guid id,ClinicalImageInput input,CancellationToken ct);
 Task<ClinicalImageDownload> DownloadImage(Guid id,Guid imageId,CancellationToken ct);
 Task<object> DischargeReport(Guid id,EmergencyDischarge input,CancellationToken ct);
}
