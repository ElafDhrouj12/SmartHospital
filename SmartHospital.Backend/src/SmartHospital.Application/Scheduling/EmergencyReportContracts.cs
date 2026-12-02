namespace SmartHospital.Application.Scheduling;
public sealed record ClinicalReportInput(string Description,string InjuryLocations,bool RequiresAdmission,DateTime? ExpectedDischargeUtc=null,IReadOnlyList<string>? AdditionalConditions=null);
public sealed record AllocateEmergencyBed(Guid DepartmentId,Guid BedId);
public sealed record ProgressInput(string Notes);
public sealed record ConditionSectionsInput(IReadOnlyList<string> Descriptions,int ExistingCount);
public sealed record ReassessmentInput(string? Reason);
public sealed record ClinicalImageInput(string FileName,string ContentType,byte[] Content,Guid? ProgressId,string? Section=null,int? ConditionNumber=null);
public sealed record ClinicalImageDownload(string FileName,string ContentType,byte[] Content);
