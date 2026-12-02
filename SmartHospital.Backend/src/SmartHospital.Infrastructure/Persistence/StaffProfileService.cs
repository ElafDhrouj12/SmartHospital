using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Application.Scheduling;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;
public sealed class StaffProfileService(HospitalDbContext db,ICurrentUser current,IEmployeeShiftService shifts):IStaffProfileService
{
 public async Task<StaffProfileDto> Get(Guid userId,CancellationToken ct)
 {
  if(!current.IsInRole(StaffRoles.Admin)||current.Id is null)throw new UnauthorizedAccessException();
  var user=await db.Users.AsNoTracking().SingleOrDefaultAsync(x=>x.Id==userId,ct)??throw new KeyNotFoundException("Staff account not found.");
  var role=await (from link in db.UserRoles join r in db.Roles on link.RoleId equals r.Id where link.UserId==userId select r.Name).FirstOrDefaultAsync(ct)??throw new StaffDirectoryRuleException("No staff role.");
  var items=new List<StaffCaseHistoryDto>();
  string? specialty=null;
  if(role is StaffRoles.Doctor or StaffRoles.Nurse)
  {
   var referrals=await (from r in db.StaffReferrals.AsNoTracking() join p in db.Patients.IgnoreQueryFilters() on r.PatientId equals p.Id where r.AssignedToUserId==userId orderby r.CreatedAt descending select new{r,p.FullName}).ToListAsync(ct);
   items.AddRange(referrals.Select(x=>new StaffCaseHistoryDto(x.r.Id,x.r.PatientId,x.FullName,"Staff referral",x.r.Status,x.r.Reason,x.r.TreatmentNotes,x.r.CompletedAtUtc??x.r.CreatedAt)));
  }
  if(role==StaffRoles.Doctor)
  {
   specialty=await db.Doctors.IgnoreQueryFilters().Where(x=>x.UserId==userId).OrderByDescending(x=>x.CreatedAt).Select(x=>x.Specialty).FirstOrDefaultAsync(ct);
   var activities=await (from a in db.DoctorActivities.AsNoTracking() join d in db.Doctors.IgnoreQueryFilters() on a.DoctorId equals d.Id join p in db.Patients.IgnoreQueryFilters() on a.PatientId equals p.Id where d.UserId==userId orderby a.PerformedAt descending select new{a,p.FullName}).ToListAsync(ct);
   items.AddRange(activities.Select(x=>new StaffCaseHistoryDto(x.a.Id,x.a.PatientId,x.FullName,x.a.ActivityType,"Recorded",x.a.Title,x.a.Notes,x.a.PerformedAt)));
  }
  if(role==StaffRoles.Nurse)
  {
   var assessments=await (from t in db.Set<TriageAssessment>().AsNoTracking() join e in db.EmergencyCases on t.EmergencyCaseId equals e.Id join p in db.Patients.IgnoreQueryFilters() on e.PatientId equals p.Id join v in db.Set<VitalSigns>() on t.Id equals v.TriageAssessmentId where t.AssessedByUserId==userId select new{t,e.PatientId,p.FullName,v}).ToListAsync(ct);
   items.AddRange(assessments.Select(x=>new StaffCaseHistoryDto(x.t.Id,x.PatientId,x.FullName,"Nursing assessment","Completed",null,x.t.Notes,x.t.AssessedAtUtc,x.t.Priority,x.v.Pulse,x.v.SystolicBp,x.v.DiastolicBp,x.v.RespiratoryRate,x.v.TemperatureC,x.v.OxygenPercent)));
   var claims=await (from e in db.EmergencyCases.AsNoTracking() join p in db.Patients.IgnoreQueryFilters() on e.PatientId equals p.Id where e.AssignedNurseUserId==userId&&e.Status=="UnderAssessment" select new{e,p.FullName}).ToListAsync(ct);
   items.AddRange(claims.Select(x=>new StaffCaseHistoryDto(x.e.Id,x.e.PatientId,x.FullName,"Nursing assessment","Under assessment",x.e.ChiefComplaint,null,x.e.ArrivalTimeUtc)));
  }
  return new(new(user.Id,user.FullName,user.Email??"",role,user.IsActive),specialty,await shifts.List(userId,ct),items.OrderByDescending(x=>x.RecordedAtUtc).ToArray());
 }
}
