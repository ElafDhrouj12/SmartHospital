using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;
public sealed partial class EmergencyWorkflow(HospitalDbContext db, ICurrentUser current, INotificationBroadcaster broadcaster, ILogger<EmergencyWorkflow> log):IEmergencyWorkflow
{
 Guid UserId=>current.Id??throw new UnauthorizedAccessException();
 bool Is(string role)=>current.IsInRole(role);
 void Require(string role){if(!Is(role))throw new UnauthorizedAccessException();}
 static string Required(string? value,int max){if(string.IsNullOrWhiteSpace(value)||value.Length>max)throw new StaffDirectoryRuleException($"Enter a description of 1 to {max} characters.");return value.Trim();}
 async Task<Guid> Department(CancellationToken ct)
 {
  var rows=await db.Departments.Where(x=>x.IsActive&&(x.Name=="Emergency Department"||x.Name=="Emergency"||x.Name=="DEMO - Emergency")).OrderBy(x=>x.Name=="Emergency Department"?0:x.Name=="Emergency"?1:2).ToListAsync(ct);
  return rows.FirstOrDefault()?.Id??throw new StaffDirectoryRuleException("Configure an active Emergency Department first.");
 }
 IQueryable<Guid> Doctors(Guid dep)=>from d in db.Doctors join u in db.Users on d.UserId equals u.Id where d.IsActive&&u.IsActive&&db.DoctorSchedules.Any(s=>s.DoctorId==d.Id&&s.IsActive&&s.DepartmentId==dep) select d.UserId;
 IQueryable<Guid> Nurses(Guid dep)=>from n in db.Nurses join u in db.Users on n.UserId equals u.Id where n.IsActive&&u.IsActive&&db.NurseShifts.Any(s=>s.NurseId==n.Id&&s.DepartmentId==dep) select n.UserId;
 async Task Access(Guid dep,CancellationToken ct)
 {
  if(Is(StaffRoles.Admin)||Is(StaffRoles.Receptionist))return;
  if(Is(StaffRoles.Doctor)&&await Doctors(dep).ContainsAsync(UserId,ct))return;
  if(Is(StaffRoles.Nurse)&&await Nurses(dep).ContainsAsync(UserId,ct))return;
  throw new UnauthorizedAccessException("Emergency department membership required.");
 }
 async Task<EmergencyCase> Case(Guid id,CancellationToken ct)=>await db.EmergencyCases.FirstOrDefaultAsync(x=>x.Id==id,ct)??throw new KeyNotFoundException("Case not found.");
 static bool Open(string s)=>s is "Waiting" or "UnderAssessment" or "Assigned" or "InTreatment";
 async Task Publish(IEnumerable<HospitalNotification> list,CancellationToken ct)
 {
  try{await broadcaster.BroadcastAsync(list.Select(n=>new NotificationDto(n.Id,n.RecipientUserId,n.Type,n.Title,n.Message,n.TargetPath,n.RelatedEntityId,n.IsRead,n.CreatedAtUtc)).ToArray(),ct);}
  catch(Exception ex){log.LogWarning(ex,"Emergency notifications persisted; live delivery unavailable.");}
 }
 public async Task<Guid> QueueArrival(Guid patientId,string? complaint,CancellationToken ct)
 {
  if(!Is(StaffRoles.Receptionist)&&!Is(StaffRoles.Doctor)&&!Is(StaffRoles.Nurse))throw new UnauthorizedAccessException();
  if(complaint?.Length>500)throw new StaffDirectoryRuleException("Complaint cannot exceed 500 characters.");
  if(!await db.Patients.AnyAsync(x=>x.Id==patientId,ct))throw new KeyNotFoundException("Patient not found.");
  if(await db.EmergencyCases.AnyAsync(x=>x.PatientId==patientId&&(x.Status=="Waiting"||x.Status=="UnderAssessment"||x.Status=="Assigned"||x.Status=="InTreatment"),ct)||await db.Admissions.AnyAsync(x=>x.PatientId==patientId&&x.DischargedAtUtc==null,ct))throw new StaffDirectoryConflictException("Patient already has an open emergency case or admission.");
  var dep=await Department(ct);
  var item=new EmergencyCase{PatientId=patientId,DepartmentId=dep,CreatedByUserId=UserId,ChiefComplaint=complaint?.Trim()};
  db.EmergencyCases.Add(item);
  var ids=await Doctors(dep).Union(Nurses(dep)).Distinct().ToListAsync(ct);
  db.HospitalNotifications.AddRange(ids.Select(id=>new HospitalNotification{RecipientUserId=id,Type="EmergencyArrival",Title="Emergency patient arrived",Message="A new emergency patient requires assessment. Open the emergency queue.",TargetPath="/emergency",RelatedEntityId=item.Id}));
  return item.Id;
 }
 public async Task PublishArrival(Guid caseId,CancellationToken ct)=>await Publish(await db.HospitalNotifications.AsNoTracking().Where(x=>x.RelatedEntityId==caseId&&x.Type=="EmergencyArrival").ToListAsync(ct),ct);
 public async Task<object> List(CancellationToken ct)
 {
  var dep=await Department(ct);
  var physician=Is(StaffRoles.Doctor);var clinical=physician||Is(StaffRoles.Nurse)||Is(StaffRoles.Admin);
  bool erAccess=true;try{await Access(dep,ct);}catch(UnauthorizedAccessException){erAccess=false;}
  var ownDoctors=db.Doctors.Where(d=>d.UserId==UserId&&d.IsActive).Select(d=>d.Id);
  var wardDepartments=from d in db.Doctors join s in db.DoctorSchedules on d.Id equals s.DoctorId where d.UserId==UserId&&d.IsActive&&s.IsActive select s.DepartmentId;
  var rows=await (from e in db.EmergencyCases.AsNoTracking() join p in db.Patients on e.PatientId equals p.Id where e.DepartmentId==dep&&((erAccess&&(e.Status=="Waiting"||e.Status=="UnderAssessment"||e.Status=="Assigned"||e.Status=="InTreatment"))||(clinical&&db.Set<EmergencyClinicalReport>().Any(r=>r.EmergencyCaseId==e.Id)&&(erAccess||(physician&&(ownDoctors.Contains(e.AssignedDoctorId!.Value)||wardDepartments.Contains(e.ReferredDepartmentId)))))) orderby e.ArrivalTimeUtc select new{e.Id,e.PatientId,PatientName=p.FullName,e.Status,e.ChiefComplaint,e.ArrivalTimeUtc,e.AssignedNurseUserId,e.AssignedDoctorId,e.ReassessmentRequestedAtUtc,e.ReassessmentReason,e.ReassessmentNurseUserId}).ToListAsync(ct);
  var result=new List<object>();
  foreach(var e in rows)
  {
   var a=await (from t in db.Set<TriageAssessment>().AsNoTracking() join v in db.Set<VitalSigns>() on t.Id equals v.TriageAssessmentId where t.EmergencyCaseId==e.Id orderby t.AssessedAtUtc descending select new{t.Priority,t.Notes,t.AssessedAtUtc,v.Pulse,v.SystolicBp,v.DiastolicBp,v.RespiratoryRate,v.TemperatureC,v.OxygenPercent}).FirstOrDefaultAsync(ct);
   var report=await db.Set<EmergencyClinicalReport>().AsNoTracking().Where(x=>x.EmergencyCaseId==e.Id).Select(x=>new{x.Id,x.RequiresAdmission,x.AllocationNurseUserId}).SingleOrDefaultAsync(ct);
   var discharged=e.Status=="Discharged"||await db.Admissions.AnyAsync(x=>x.EmergencyCaseId==e.Id&&x.DischargedAtUtc!=null,ct);
   result.Add(new{e.Id,e.PatientId,e.PatientName,e.Status,e.ChiefComplaint,e.ArrivalTimeUtc,e.AssignedNurseUserId,e.AssignedDoctorId,IsMyTask=e.AssignedNurseUserId==UserId,Assessment=a,e.ReassessmentRequestedAtUtc,e.ReassessmentReason,ReassessmentClaimed=e.ReassessmentNurseUserId!=null,IsMyReassessment=e.ReassessmentNurseUserId==UserId,HasReport=report!=null,IsDischarged=discharged,AwaitingBed=report!=null&&report.RequiresAdmission&&e.Status=="InTreatment",CanAllocate=report!=null&&report.AllocationNurseUserId==UserId&&e.Status=="InTreatment"});
  }
  return result;
 }
 public async Task<object> Tasks(CancellationToken ct)
 {
  Require(StaffRoles.Nurse);
  return await (from t in db.Set<TriageAssessment>().AsNoTracking() join e in db.EmergencyCases on t.EmergencyCaseId equals e.Id join p in db.Patients on e.PatientId equals p.Id join v in db.Set<VitalSigns>() on t.Id equals v.TriageAssessmentId where t.AssessedByUserId==UserId orderby t.AssessedAtUtc descending select new{t.Id,CaseId=e.Id,PatientName=p.FullName,t.Priority,t.Notes,t.AssessedAtUtc,v.Pulse,v.SystolicBp,v.DiastolicBp,v.RespiratoryRate,v.TemperatureC,v.OxygenPercent}).ToListAsync(ct);
 }
 public async Task<object> Claim(Guid id,CancellationToken ct)
 {
  Require(StaffRoles.Nurse);await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await Access(e.DepartmentId,ct);
  if(e.Status!="Waiting"||e.AssignedNurseUserId!=null)throw new StaffDirectoryConflictException("Initial assessment already claimed.");
  e.AssignedNurseUserId=UserId;e.Status="UnderAssessment";e.UpdatedAt=DateTime.UtcNow;
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{e.Id,e.Status};
 }
 public async Task<object> Assess(Guid id,NursingAssessment input,CancellationToken ct)
 {
  Require(StaffRoles.Nurse);var condition=Required(input.Condition,1000);
  if(input.Priority is <1 or >5||input.Pulse is <0 or >350||input.SystolicBp is <0 or >350||input.DiastolicBp is <0 or >250||input.RespiratoryRate is <0 or >150||input.TemperatureC is <20 or >50||input.OxygenPercent is <0 or >100)throw new StaffDirectoryRuleException("Invalid measurement or priority.");
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var e=await Case(id,ct);await Access(e.DepartmentId,ct);
  var recheck=e.ReassessmentRequestedAtUtc!=null;
  if(await Closed(e,ct)||(recheck?e.ReassessmentNurseUserId!=UserId:e.AssignedNurseUserId!=UserId||e.Status!="UnderAssessment"))throw new StaffDirectoryConflictException("Only the nurse holding the assessment task can complete it.");
  var a=new TriageAssessment{EmergencyCaseId=id,AssessedByUserId=UserId,Priority=input.Priority,Notes=condition};
  db.Add(a);db.Add(new VitalSigns{TriageAssessmentId=a.Id,Pulse=input.Pulse,SystolicBp=input.SystolicBp,DiastolicBp=input.DiastolicBp,RespiratoryRate=input.RespiratoryRate,TemperatureC=input.TemperatureC,OxygenPercent=input.OxygenPercent});
  if(!recheck)e.Status="Assigned";else {e.ReassessmentRequestedAtUtc=null;e.ReassessmentReason=null;e.ReassessmentNurseUserId=null;}e.UpdatedAt=DateTime.UtcNow;
  var ids=await Doctors(e.DepartmentId).Distinct().ToListAsync(ct);
  var notices=ids.Select(uid=>new HospitalNotification{RecipientUserId=uid,Type="EmergencyAssessmentReady",Title="Nursing assessment completed",Message="Emergency assessment is ready for physician review.",TargetPath="/emergency",RelatedEntityId=id}).ToArray();
  db.AddRange(notices);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await Publish(notices,ct);return new{e.Id,e.Status,AssessmentId=a.Id};
 }
 public async Task<object> Beds(Guid departmentId,CancellationToken ct)
 {
  if(!Is(StaffRoles.Doctor)&&!Is(StaffRoles.Nurse))throw new UnauthorizedAccessException();await Access(await Department(ct),ct);
  return await (from b in db.Beds.AsNoTracking() join r in db.Rooms on b.RoomId equals r.Id join d in db.Departments on r.DepartmentId equals d.Id where r.DepartmentId==departmentId&&d.IsActive&&r.IsActive&&b.Status=="Available"&&!db.Admissions.Any(a=>a.BedId==b.Id&&a.DischargedAtUtc==null) orderby r.Name,b.Label select new{BedId=b.Id,BedLabel=b.Label,RoomId=r.Id,RoomName=r.Name}).ToListAsync(ct);
 }
 public Task<object> Refer(Guid id,EmergencyReferral input,CancellationToken ct)=>throw new StaffDirectoryRuleException("Create a clinical report and let the assigned nurse allocate the bed.");
 public async Task<object> Referrals(CancellationToken ct)
 {
  var uid=UserId;var admin=Is(StaffRoles.Admin);var doctor=Is(StaffRoles.Doctor);var nurse=Is(StaffRoles.Nurse);
  if(!admin&&!doctor&&!nurse)return Array.Empty<object>();
  var doctorDeps=from x in db.Doctors join m in db.DoctorSchedules on x.Id equals m.DoctorId where x.UserId==uid&&x.IsActive&&m.IsActive&&m.DepartmentId!=null select m.DepartmentId!.Value;
  var nurseDeps=db.Nurses.Where(x=>x.UserId==uid&&x.IsActive&&x.DepartmentId!=null).Select(x=>x.DepartmentId!.Value);
  var shiftDeps=from x in db.Nurses join s in db.NurseShifts on x.Id equals s.NurseId where x.UserId==uid&&x.IsActive&&s.DepartmentId!=null select s.DepartmentId!.Value;
  var ownDoctors=db.Doctors.Where(x=>x.UserId==uid&&x.IsActive).Select(x=>x.Id);
  return await (from e in db.EmergencyCases.AsNoTracking() join p in db.Patients on e.PatientId equals p.Id join d in db.Departments on e.ReferredDepartmentId equals d.Id join a in db.Set<EmergencyDoctorEvent>() on e.Id equals a.EmergencyCaseId
    where a.EventType=="Referred"&&(admin||(doctor&&(doctorDeps.Contains(d.Id)||ownDoctors.Contains(a.DoctorId)))||(nurse&&(shiftDeps.Contains(d.Id))))
    orderby a.OccurredAtUtc descending select new{e.Id,PatientName=p.FullName,DepartmentName=d.Name,e.Status,ClinicalNotes=db.DoctorActivities.Where(x=>x.Id==a.DoctorActivityId).Select(x=>x.Notes).FirstOrDefault()??a.Summary,ReferredAtUtc=a.OccurredAtUtc}).ToListAsync(ct);
 }
 public async Task<object> Admissions(bool discharged,CancellationToken ct)
 {
  if(!Is(StaffRoles.Admin)&&!Is(StaffRoles.Doctor)&&!Is(StaffRoles.Nurse))throw new UnauthorizedAccessException();
  var uid=UserId;
  var admin=Is(StaffRoles.Admin);
  var doctorRole=Is(StaffRoles.Doctor);
  var nurseRole=Is(StaffRoles.Nurse);
  var doctorDepartments=from d in db.Doctors join m in db.DoctorSchedules on d.Id equals m.DoctorId join u in db.Users on d.UserId equals u.Id where d.UserId==uid&&d.IsActive&&u.IsActive&&m.IsActive&&m.DepartmentId!=null select m.DepartmentId!.Value;
  var nurseDepartments=from n in db.Nurses join u in db.Users on n.UserId equals u.Id where n.UserId==uid&&n.IsActive&&u.IsActive&&n.DepartmentId!=null select n.DepartmentId!.Value;
  var nurseShiftDepartments=from n in db.Nurses join u in db.Users on n.UserId equals u.Id join s in db.NurseShifts on n.Id equals s.NurseId where n.UserId==uid&&n.IsActive&&u.IsActive&&s.DepartmentId!=null select s.DepartmentId!.Value;
  var ownDoctors=db.Doctors.Where(x=>x.UserId==uid&&x.IsActive).Select(x=>x.Id);
  return await (from a in db.Admissions.AsNoTracking() join p in db.Patients on a.PatientId equals p.Id join b in db.Beds on a.BedId equals b.Id join r in db.Rooms on b.RoomId equals r.Id join d in db.Departments on a.DepartmentId equals d.Id where (a.DischargedAtUtc!=null)==discharged&&(admin||(doctorRole&&(doctorDepartments.Contains(a.DepartmentId)||ownDoctors.Contains(a.DoctorId)))||(nurseRole&&(nurseShiftDepartments.Contains(a.DepartmentId)))) orderby a.AdmittedAtUtc descending select new{a.Id,PatientName=p.FullName,DepartmentName=d.Name,RoomName=r.Name,BedLabel=b.Label,a.AdmittedAtUtc,a.ExpectedDischargeUtc,a.DischargedAtUtc,a.DischargeNotes,CanDischarge=doctorRole&&(doctorDepartments.Contains(a.DepartmentId)||ownDoctors.Contains(a.DoctorId))}).ToListAsync(ct);
 }
 public async Task<object> Discharge(Guid id,EmergencyDischarge input,CancellationToken ct)
 {
  Require(StaffRoles.Doctor);var notes=Required(input.Notes,2000);await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  var a=await db.Admissions.FirstOrDefaultAsync(x=>x.Id==id,ct)??throw new KeyNotFoundException("Admission not found.");
  var doctor=await db.Doctors.FirstOrDefaultAsync(x=>x.UserId==UserId&&x.IsActive,ct)??throw new UnauthorizedAccessException();
  if(doctor.Id!=a.DoctorId&&!await Doctors(a.DepartmentId).ContainsAsync(UserId,ct))throw new UnauthorizedAccessException();
  if(a.DischargedAtUtc!=null)throw new StaffDirectoryConflictException("Already discharged.");
  var bed=await db.Beds.SingleAsync(x=>x.Id==a.BedId,ct);if(bed.Status!="Occupied")throw new StaffDirectoryConflictException("Bed status conflict.");
  a.DischargedAtUtc=DateTime.UtcNow;a.DischargedByUserId=UserId;a.DischargeNotes=notes;bed.Status="Available";bed.UpdatedAt=DateTime.UtcNow;
  db.Add(new DoctorActivity{DoctorId=doctor.Id,PatientId=a.PatientId,ActivityType="Discharge",Title="Inpatient discharge",Notes=notes,RecordedByUserId=UserId,PerformedAt=DateTime.UtcNow});
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return new{a.Id,a.DischargedAtUtc};
 }
}
