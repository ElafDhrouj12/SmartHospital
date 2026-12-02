using System.Data;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;
public sealed partial class EmergencyWorkflow
{
 async Task<Doctor> ReportDoctor(EmergencyCase e,CancellationToken ct)
 {
  Require(StaffRoles.Doctor);
  var d=await db.Doctors.FirstOrDefaultAsync(x=>x.UserId==UserId&&x.IsActive,ct)??throw new UnauthorizedAccessException();
  if(!await Doctors(e.DepartmentId).ContainsAsync(UserId,ct)&&e.AssignedDoctorId!=d.Id&&!(e.ReferredDepartmentId.HasValue&&await Doctors(e.ReferredDepartmentId.Value).ContainsAsync(UserId,ct)))throw new UnauthorizedAccessException();
  return d;
 }
 async Task<EmergencyClinicalReport> ExistingReport(Guid id,CancellationToken ct)=>await db.Set<EmergencyClinicalReport>().SingleOrDefaultAsync(x=>x.EmergencyCaseId==id,ct)??throw new KeyNotFoundException("Report not found.");
 async Task<bool> Closed(EmergencyCase e,CancellationToken ct)=>e.Status is "Cancelled" or "Discharged" || await db.Admissions.AnyAsync(x=>x.EmergencyCaseId==e.Id&&x.DischargedAtUtc!=null,ct);
 HospitalNotification Notice(Guid uid,Guid id,string type,string title,string message)=>new(){RecipientUserId=uid,Type=type,Title=title,Message=message,RelatedEntityId=id,TargetPath="/emergency?case="+id};
 public async Task<object> RequestReassessment(Guid id,ReassessmentInput input,CancellationToken ct)
 {
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await ReportDoctor(e,ct);
  if(await Closed(e,ct)||!await db.Set<TriageAssessment>().AnyAsync(x=>x.EmergencyCaseId==id,ct)||e.ReassessmentRequestedAtUtc!=null)throw new StaffDirectoryConflictException("A completed initial assessment and no pending re-examination are required.");
  if(input.Reason?.Length>1000)throw new StaffDirectoryRuleException("Reason too long.");
  var ids=await Nurses(e.DepartmentId).Distinct().ToListAsync(ct);
  if(ids.Count==0)throw new StaffDirectoryConflictException("No nurses are scheduled in the emergency department.");
  e.ReassessmentRequestedAtUtc=DateTime.UtcNow;e.ReassessmentReason=string.IsNullOrWhiteSpace(input.Reason)?null:input.Reason.Trim();e.ReassessmentNurseUserId=null;e.UpdatedAt=DateTime.UtcNow;
  var notices=ids.Select(uid=>Notice(uid,id,"EmergencyReassessmentRequested","Vital signs re-examination requested","The physician requests another vital signs assessment."+(e.ReassessmentReason==null?"":" Open the case to read the physician message."))).ToArray();
  db.AddRange(notices);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await tx.DisposeAsync();await Publish(notices,ct);return new{e.Id,e.ReassessmentRequestedAtUtc};
 }
 public async Task<object> ClaimReassessment(Guid id,CancellationToken ct)
 {
  Require(StaffRoles.Nurse);await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await Access(e.DepartmentId,ct);
  if(await Closed(e,ct)||e.ReassessmentRequestedAtUtc==null||e.ReassessmentNurseUserId!=null)throw new StaffDirectoryConflictException("Re-examination is unavailable or already claimed.");
  e.ReassessmentNurseUserId=UserId;e.UpdatedAt=DateTime.UtcNow;
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{e.Id};
 }
 public async Task<object> Assessments(Guid id,CancellationToken ct)
 {
  var e=await Case(id,ct);if(Is(StaffRoles.Doctor))await ReportDoctor(e,ct);else if(Is(StaffRoles.Nurse)||Is(StaffRoles.Admin))await Access(e.DepartmentId,ct);else throw new UnauthorizedAccessException();
  return await (from t in db.Set<TriageAssessment>().AsNoTracking() join v in db.Set<VitalSigns>() on t.Id equals v.TriageAssessmentId join u in db.Users on t.AssessedByUserId equals u.Id where t.EmergencyCaseId==id orderby t.AssessedAtUtc descending select new{t.Id,t.Priority,t.Notes,t.AssessedAtUtc,NurseName=u.FullName,v.Pulse,v.SystolicBp,v.DiastolicBp,v.RespiratoryRate,v.TemperatureC,v.OxygenPercent}).ToListAsync(ct);
 }
 public async Task<object> CreateReport(Guid id,ClinicalReportInput input,CancellationToken ct)
 {
  var description=Required(input.Description,4000);var locations=input.InjuryLocations?.Trim()??"";
  if(locations.Length>2000)throw new StaffDirectoryRuleException("Injury description too long.");
  var additional=input.AdditionalConditions??Array.Empty<string>();
  if(additional.Count>14)throw new StaffDirectoryRuleException("Maximum 15 condition descriptions per report.");
  var descriptions=additional.Select(x=>Required(x,4000)).ToArray();
  if(input.ExpectedDischargeUtc.HasValue&&(!input.RequiresAdmission||input.ExpectedDischargeUtc.Value.Kind!=DateTimeKind.Utc||input.ExpectedDischargeUtc<=DateTime.UtcNow))throw new StaffDirectoryRuleException("Expected discharge must be a future UTC time for an admission.");
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);var doctor=await ReportDoctor(e,ct);
  if(e.Status!="Assigned"||e.ReassessmentRequestedAtUtc!=null||await db.Set<EmergencyClinicalReport>().AnyAsync(x=>x.EmergencyCaseId==id,ct))throw new StaffDirectoryConflictException("Complete nursing assessment before creating a report; only one report is allowed.");
  var latest=await db.Set<TriageAssessment>().Where(x=>x.EmergencyCaseId==id).OrderByDescending(x=>x.AssessedAtUtc).FirstOrDefaultAsync(ct)??throw new StaffDirectoryConflictException("Vital signs are required.");
  if(input.RequiresAdmission&&!await Nurses(e.DepartmentId).ContainsAsync(latest.AssessedByUserId,ct))throw new StaffDirectoryConflictException("The assessing nurse must have an emergency shift to allocate a bed.");
  var report=new EmergencyClinicalReport{EmergencyCaseId=id,DoctorId=doctor.Id,Description=description,InjuryLocations=locations,RequiresAdmission=input.RequiresAdmission,AllocationNurseUserId=input.RequiresAdmission?latest.AssessedByUserId:null,ExpectedDischargeUtc=input.ExpectedDischargeUtc};
  db.Add(report);
  for(int i=0;i<descriptions.Length;i++)db.Add(new EmergencyConditionSection{ReportId=report.Id,DoctorId=doctor.Id,Number=i+2,Description=descriptions[i]});
  e.AssignedDoctorId=doctor.Id;e.Status="InTreatment";e.UpdatedAt=DateTime.UtcNow;
  db.Add(new DoctorActivity{DoctorId=doctor.Id,PatientId=e.PatientId,ActivityType="EmergencyReferral",Title="Emergency clinical report",Notes=description[..Math.Min(2000,description.Length)],RecordedByUserId=UserId,PerformedAt=DateTime.UtcNow});
  var notices=input.RequiresAdmission?new[]{Notice(latest.AssessedByUserId,id,"EmergencyBedAllocationRequested","Hospital admission requested","Select a ward, available room and bed for the patient.")}:Array.Empty<HospitalNotification>();
  db.AddRange(notices);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await tx.DisposeAsync();await Publish(notices,ct);return new{report.Id,e.Status};
 }
 public async Task<object> Report(Guid id,CancellationToken ct)
 {
  var e=await Case(id,ct);if(Is(StaffRoles.Doctor))await ReportDoctor(e,ct);else if(!Is(StaffRoles.Admin))throw new UnauthorizedAccessException();
  var r=await ExistingReport(id,ct);
  var progress=await (from p in db.Set<EmergencyProgress>().AsNoTracking() join d in db.Doctors.IgnoreQueryFilters() on p.DoctorId equals d.Id join u in db.Users on d.UserId equals u.Id where p.ReportId==r.Id orderby p.CreatedAt descending select new{p.Id,p.Notes,p.CreatedAt,DoctorName=u.FullName}).ToListAsync(ct);
  var conditions=await db.Set<EmergencyConditionSection>().AsNoTracking().Where(x=>x.ReportId==r.Id).OrderBy(x=>x.Number).Select(x=>new{x.Number,x.Description,x.CreatedAt}).ToListAsync(ct);
  var images=await db.Set<EmergencyReportImage>().AsNoTracking().Where(x=>x.ReportId==r.Id).Select(x=>new{x.Id,x.ProgressId,x.Section,x.ConditionNumber,x.FileName,x.ContentType,x.CreatedAt}).ToListAsync(ct);
  var admission=await (from a in db.Admissions.AsNoTracking() join d in db.Departments on a.DepartmentId equals d.Id join b in db.Beds on a.BedId equals b.Id join room in db.Rooms on b.RoomId equals room.Id where a.EmergencyCaseId==id select new{a.Id,a.AdmittedAtUtc,a.DischargedAtUtc,a.DischargeNotes,a.ExpectedDischargeUtc,DepartmentName=d.Name,RoomName=room.Name,BedLabel=b.Label}).SingleOrDefaultAsync(ct);
  return new{r.Id,r.Description,r.InjuryLocations,r.RequiresAdmission,r.ExpectedDischargeUtc,r.CreatedAt,Conditions=conditions,Progress=progress,Images=images,Admission=admission,IsDischarged=e.Status=="Discharged"||admission?.DischargedAtUtc!=null,CanEdit=Is(StaffRoles.Doctor)&&!await Closed(e,ct)};
 }
 public async Task<object> AllocateBed(Guid id,AllocateEmergencyBed input,CancellationToken ct)
 {
  Require(StaffRoles.Nurse);await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await Access(e.DepartmentId,ct);var r=await ExistingReport(id,ct);
  if(r.AllocationNurseUserId!=UserId)throw new UnauthorizedAccessException("Only the nurse assigned to the admission request may allocate a bed.");
  if(e.Status!="InTreatment"||!r.RequiresAdmission||await db.Admissions.AnyAsync(x=>x.EmergencyCaseId==id,ct))throw new StaffDirectoryConflictException("No pending admission.");
  var bed=await (from b in db.Beds join room in db.Rooms on b.RoomId equals room.Id join d in db.Departments on room.DepartmentId equals d.Id where b.Id==input.BedId&&d.Id==input.DepartmentId&&d.IsActive&&room.IsActive&&b.Status=="Available" select b).FirstOrDefaultAsync(ct);
  if(bed==null||await db.Admissions.AnyAsync(x=>x.DischargedAtUtc==null&&(x.BedId==input.BedId||x.PatientId==e.PatientId),ct))throw new StaffDirectoryConflictException("Bed unavailable or patient already admitted.");
  var a=new Admission{EmergencyCaseId=id,PatientId=e.PatientId,DoctorId=r.DoctorId,DepartmentId=input.DepartmentId,BedId=bed.Id,ExpectedDischargeUtc=r.ExpectedDischargeUtc};
  db.Add(a);bed.Status="Occupied";bed.UpdatedAt=DateTime.UtcNow;e.Status="Admitted";e.ReferredDepartmentId=input.DepartmentId;e.UpdatedAt=DateTime.UtcNow;
  var ids=await Doctors(input.DepartmentId).Union(Nurses(input.DepartmentId)).ToListAsync(ct);
  var physician=await db.Doctors.Where(x=>x.Id==r.DoctorId).Select(x=>x.UserId).SingleAsync(ct);ids.Add(physician);
  var notices=ids.Distinct().Select(uid=>Notice(uid,id,"EmergencyBedAllocated","Patient admitted","The nurse allocated a hospital bed.")).ToArray();
  db.AddRange(notices);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await tx.DisposeAsync();await Publish(notices,ct);return new{e.Id,e.Status,AdmissionId=a.Id};
 }
 public async Task<object> AddConditions(Guid id,ConditionSectionsInput input,CancellationToken ct)
 {
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);var doctor=await ReportDoctor(e,ct);var r=await ExistingReport(id,ct);
  if(await Closed(e,ct))throw new StaffDirectoryConflictException("Patient already discharged.");
  var count=1+await db.Set<EmergencyConditionSection>().IgnoreQueryFilters().CountAsync(x=>x.ReportId==r.Id,ct);
  if(input.ExistingCount!=count)throw new StaffDirectoryConflictException("Report changed. Reload before adding descriptions.");
  if(input.Descriptions==null||input.Descriptions.Count==0||count+input.Descriptions.Count>15)throw new StaffDirectoryRuleException("Maximum 15 condition descriptions per report.");
  var rows=input.Descriptions.Select((description,i)=>new EmergencyConditionSection{ReportId=r.Id,DoctorId=doctor.Id,Number=count+i+1,Description=Required(description,4000)}).ToArray();
  db.AddRange(rows);
  foreach(var row in rows)db.Add(new DoctorActivity{DoctorId=doctor.Id,PatientId=e.PatientId,ActivityType="EmergencyReferral",Title="Condition description "+row.Number,Notes=row.Description[..Math.Min(2000,row.Description.Length)],RecordedByUserId=UserId,PerformedAt=DateTime.UtcNow});
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return rows.Select(x=>new{x.Number,x.Description}).ToArray();
 }
 public async Task<object> AddProgress(Guid id,ProgressInput input,CancellationToken ct)
 {
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);var doctor=await ReportDoctor(e,ct);var r=await ExistingReport(id,ct);
  if(await Closed(e,ct))throw new StaffDirectoryConflictException("Patient already discharged.");
  var p=new EmergencyProgress{ReportId=r.Id,DoctorId=doctor.Id,Notes=Required(input.Notes,4000)};db.Add(p);
  db.Add(new DoctorActivity{DoctorId=doctor.Id,PatientId=e.PatientId,ActivityType="EmergencyReferral",Title="Treatment progress",Notes=p.Notes[..Math.Min(2000,p.Notes.Length)],RecordedByUserId=UserId,PerformedAt=DateTime.UtcNow});
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{p.Id};
 }
 public async Task<object> UploadImage(Guid id,ClinicalImageInput input,CancellationToken ct)
 {
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await ReportDoctor(e,ct);var r=await ExistingReport(id,ct);
  if(await Closed(e,ct))throw new StaffDirectoryConflictException("Patient already discharged.");
  var bytes=input.Content;
  if(bytes.Length<8||bytes.Length>5*1024*1024)throw new StaffDirectoryRuleException("Image must be at most 5 MB.");
  bool png=bytes.AsSpan(0,8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10});
  bool jpg=bytes[0]==255&&bytes[1]==216&&bytes[2]==255;
  if(!png&&!jpg)throw new StaffDirectoryRuleException("Only PNG and JPEG images are supported.");
  var section=input.Section??(input.ProgressId.HasValue?"TreatmentProgress":"CaseDescription");
  if(input.ProgressId.HasValue?section!="TreatmentProgress":section is not ("CaseDescription" or "Injuries"))
   throw new StaffDirectoryRuleException("Select a valid image section.");
  if(input.ConditionNumber.HasValue&&(section!="CaseDescription"||input.ProgressId.HasValue||input.ConditionNumber<1||input.ConditionNumber>15||(input.ConditionNumber>1&&!await db.Set<EmergencyConditionSection>().AnyAsync(x=>x.ReportId==r.Id&&x.Number==input.ConditionNumber,ct))))throw new StaffDirectoryRuleException("Condition description does not belong to this report.");
  if(input.ProgressId.HasValue&&!await db.Set<EmergencyProgress>().AnyAsync(x=>x.Id==input.ProgressId&&x.ReportId==r.Id,ct))throw new StaffDirectoryRuleException("Progress entry does not belong to this report.");
  if(await db.Set<EmergencyReportImage>().CountAsync(x=>x.ReportId==r.Id,ct)>=20)throw new StaffDirectoryRuleException("Maximum 20 images per report.");
  var name=Path.GetFileName(input.FileName).Replace("\\","_");if(name.Length>180)name=name[..180];
  var image=new EmergencyReportImage{ReportId=r.Id,ProgressId=input.ProgressId,Section=section,ConditionNumber=input.ConditionNumber,UploadedByUserId=UserId,FileName=name,ContentType=png?"image/png":"image/jpeg",Content=bytes};
  db.Add(image);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{image.Id,image.FileName,image.ProgressId,image.Section,image.ConditionNumber};
 }
 public async Task<ClinicalImageDownload> DownloadImage(Guid id,Guid imageId,CancellationToken ct)
 {
  var e=await Case(id,ct);if(Is(StaffRoles.Doctor))await ReportDoctor(e,ct);else if(!Is(StaffRoles.Admin))throw new UnauthorizedAccessException();
  var r=await ExistingReport(id,ct);var image=await db.Set<EmergencyReportImage>().AsNoTracking().SingleOrDefaultAsync(x=>x.Id==imageId&&x.ReportId==r.Id,ct)??throw new KeyNotFoundException("Image not found.");
  return new(image.FileName,image.ContentType,image.Content);
 }
 public async Task<object> DischargeReport(Guid id,EmergencyDischarge input,CancellationToken ct)
 {
  var e=await Case(id,ct);await ReportDoctor(e,ct);var r=await ExistingReport(id,ct);
  var admission=await db.Admissions.AsNoTracking().SingleOrDefaultAsync(x=>x.EmergencyCaseId==id,ct);
  if(admission!=null)return await Discharge(admission.Id,input,ct);
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);await db.Entry(e).ReloadAsync(ct);
  if(e.Status!="InTreatment"||r.RequiresAdmission||e.ReassessmentRequestedAtUtc!=null)throw new StaffDirectoryConflictException("Finish the pending admission or assessment before discharge.");
  var doctor=await ReportDoctor(e,ct);var notes=Required(input.Notes,2000);
  e.Status="Discharged";e.UpdatedAt=DateTime.UtcNow;db.Add(new EmergencyProgress{ReportId=r.Id,DoctorId=doctor.Id,Notes=notes});
  db.Add(new DoctorActivity{DoctorId=doctor.Id,PatientId=e.PatientId,ActivityType="Discharge",Title="Emergency discharge",Notes=notes,RecordedByUserId=UserId,PerformedAt=DateTime.UtcNow});
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{e.Id,e.Status};
 }
}
