using SmartHospital.Domain.Common;
namespace SmartHospital.Domain.Entities;
public sealed class EmergencyClinicalReport : BaseEntity
{
 public Guid EmergencyCaseId {get;set;}
 public Guid DoctorId {get;set;}
 public string Description {get;set;}="";
 public string InjuryLocations {get;set;}="";
 public bool RequiresAdmission {get;set;}
 public Guid? AllocationNurseUserId {get;set;}
 public DateTime? ExpectedDischargeUtc {get;set;}
 public byte[] RowVersion {get;set;}=[];
}
public sealed class EmergencyProgress : BaseEntity
{
 public Guid ReportId {get;set;}
 public Guid DoctorId {get;set;}
 public string Notes {get;set;}="";
}
public sealed class EmergencyReportImage : BaseEntity
{
 public Guid ReportId {get;set;}
 public Guid? ProgressId {get;set;}
 public int? ConditionNumber {get;set;}
 public string Section {get;set;}="CaseDescription";
 public Guid UploadedByUserId {get;set;}
 public string FileName {get;set;}="";
 public string ContentType {get;set;}="";
 public byte[] Content {get;set;}=[];
}

public sealed class EmergencyConditionSection : BaseEntity
{
 public Guid ReportId {get;set;}
 public Guid DoctorId {get;set;}
 public int Number {get;set;}
 public string Description {get;set;}="";
}