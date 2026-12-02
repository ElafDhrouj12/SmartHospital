using SmartHospital.Domain.Common;
namespace SmartHospital.Domain.Entities;
public sealed class Admission : BaseEntity
{
 public Guid EmergencyCaseId {get;set;}
 public Guid PatientId {get;set;}
 public Guid DoctorId {get;set;}
 public Guid DepartmentId {get;set;}
 public Guid BedId {get;set;}
 public DateTime AdmittedAtUtc {get;set;}=DateTime.UtcNow;
 public DateTime? ExpectedDischargeUtc {get;set;}
 public DateTime? DischargedAtUtc {get;set;}
 public Guid? DischargedByUserId {get;set;}
 public string? DischargeNotes {get;set;}
 public byte[] RowVersion {get;set;}=[];
}
