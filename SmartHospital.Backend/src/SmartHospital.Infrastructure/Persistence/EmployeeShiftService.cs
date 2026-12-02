using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;

public sealed class EmployeeShiftService(HospitalDbContext db, ICurrentUser current, ISchedulingService doctors, IStaffCaseService nurses, INotificationBroadcaster broadcaster, ILogger<EmployeeShiftService> logger):IEmployeeShiftService
{
 private Guid Own=>current.Id??throw new UnauthorizedAccessException();
 private void Admin(){if(!current.IsInRole(StaffRoles.Admin))throw new UnauthorizedAccessException();}
 private static EmployeeShiftDto Map(EmployeeShift x,string? department)=>new(x.Id,x.DayOfWeek,x.StartTime,x.EndTime,Convert.ToBase64String(x.RowVersion),x.DepartmentId,department,Notes:x.Notes);
 private static EmployeeShiftDto Map(ShiftDto x)=>new(x.Id,x.DayOfWeek,x.StartTime,x.EndTime,x.RowVersion,x.DepartmentId,x.DepartmentName,Notes:x.Notes);
 private static EmployeeShiftDto Map(NurseShiftDto x)=>new(x.Id,x.DayOfWeek,x.StartTime,x.EndTime,x.RowVersion,x.DepartmentId,x.DepartmentName,x.DoctorId,x.DoctorName,x.Notes);
 internal static string? CleanNotes(string? text)
 {
  if(text?.Length>1000)throw new StaffDirectoryRuleException("Notes cannot exceed 1000 characters.");
  return string.IsNullOrWhiteSpace(text)?null:text.Trim();
 }
 private async Task<(Guid? Doctor,Guid? Nurse)> Profiles(Guid uid,CancellationToken ct)
 {
  var doctor=await db.Doctors.Where(x=>x.UserId==uid&&x.IsActive).Select(x=>(Guid?)x.Id).FirstOrDefaultAsync(ct);
  var nurse=await db.Nurses.Where(x=>x.UserId==uid&&x.IsActive).Select(x=>(Guid?)x.Id).FirstOrDefaultAsync(ct);
  return (doctor,nurse);
 }
 public async Task<IReadOnlyList<EmployeeShiftDto>> List(Guid? userId,CancellationToken ct)
 {
  if(userId.HasValue&&userId.Value!=Own)Admin();
  var uid=userId??Own;
  var p=await Profiles(uid,ct);
  var genericRows=await db.EmployeeShifts.AsNoTracking().Where(x=>x.UserId==uid).ToListAsync(ct);
  var names=await db.Departments.IgnoreQueryFilters().ToDictionaryAsync(x=>x.Id,x=>x.Name,ct);
  var result=genericRows.Select(x=>Map(x,x.DepartmentId is Guid id?names.GetValueOrDefault(id):null)).ToList();
  if(p.Doctor.HasValue)result.AddRange((await doctors.Shifts(p.Doctor.Value,ct)).Where(x=>x.IsActive).Select(Map));
  if(p.Nurse.HasValue)result.AddRange((await nurses.NurseShifts(p.Nurse.Value,ct)).Select(Map));
  return result.OrderBy(x=>x.DayOfWeek).ThenBy(x=>x.StartTime).ToArray();
 }
 private static WeeklyShiftEntry Entry(EmployeeShiftDto x)=>new(x.Id,x.RowVersion,x.DayOfWeek,x.StartTime,x.EndTime,x.DepartmentId,x.DoctorId,x.Notes);
 private static WeeklyShiftVersion Version(EmployeeShiftDto x)=>new(x.Id,x.RowVersion);
 public async Task<EmployeeShiftDto> Add(Guid uid,EmployeeShiftInput input,CancellationToken ct)
 {
  Admin();var old=await List(uid,ct);
  var entries=old.Select(Entry).Append(new(null,null,input.DayOfWeek,input.StartTime,input.EndTime,input.DepartmentId,input.DoctorId,input.Notes)).ToArray();
  var saved=await SaveWeek(uid,new(entries,old.Select(Version).ToArray()),ct);
  return saved.Single(x=>!old.Any(o=>o.Id==x.Id));
 }
 public async Task<EmployeeShiftDto> Update(Guid uid,Guid id,EmployeeShiftChange input,CancellationToken ct)
 {
  Admin();var old=await List(uid,ct);
  if(!old.Any(x=>x.Id==id))throw new KeyNotFoundException("Shift not found.");
  var entries=old.Select(x=>x.Id==id?new WeeklyShiftEntry(id,input.RowVersion,input.DayOfWeek,input.StartTime,input.EndTime,input.DepartmentId,input.DoctorId,input.Notes):Entry(x)).ToArray();
  var saved=await SaveWeek(uid,new(entries,old.Select(Version).ToArray()),ct);return saved.Single(x=>x.Id==id);
 }
 public async Task Remove(Guid uid,Guid id,string version,CancellationToken ct)
 {
  Admin();var old=await List(uid,ct);
  var item=old.SingleOrDefault(x=>x.Id==id)??throw new KeyNotFoundException("Shift not found.");
  if(item.RowVersion!=version)throw new StaffDirectoryConflictException("Schedule changed. Refresh and retry.");
  await SaveWeek(uid,new(old.Where(x=>x.Id!=id).Select(Entry).ToArray(),old.Select(Version).ToArray()),ct);
 }
 public async Task<IReadOnlyList<EmployeeShiftDto>> SaveWeek(Guid uid,WeeklyShiftInput input,CancellationToken ct)
 {
  Admin();
  if(input.Shifts is null||input.Original is null||input.Shifts.Count>100)throw new StaffDirectoryRuleException("Invalid weekly schedule.");
  await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
  if(!await db.Users.AnyAsync(x=>x.Id==uid&&x.IsActive,ct))throw new StaffDirectoryRuleException("Employee account is inactive or missing.");
  var roles=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.Id where ur.UserId==uid select r.Name).ToListAsync(ct);
  var p=await Profiles(uid,ct);
  var isDoctor=roles.Contains(StaffRoles.Doctor);var isNurse=roles.Contains(StaffRoles.Nurse);var isReceptionist=roles.Contains(StaffRoles.Receptionist);
  if(isDoctor&&!p.Doctor.HasValue||isNurse&&!p.Nurse.HasValue)throw new StaffDirectoryRuleException("Create or activate the clinical profile first.");
  var old=await List(uid,ct);
  if(input.Original.Count!=old.Count||input.Original.Select(x=>x.Id).Distinct().Count()!=old.Count||old.Any(x=>!input.Original.Any(v=>v.Id==x.Id&&v.RowVersion==x.RowVersion)))
   throw new StaffDirectoryConflictException("Schedule changed. Refresh and retry.");
  var entries=input.Shifts.ToArray();
  if(entries.Where(x=>x.Id.HasValue).GroupBy(x=>x.Id).Any(g=>g.Count()>1))throw new StaffDirectoryRuleException("Duplicate shift.");
  foreach(var e in entries)
  {
   if(e.DayOfWeek is <0 or >6||e.StartTime>=e.EndTime)throw new StaffDirectoryRuleException("Choose a valid weekday and same-day working hours.");
   CleanNotes(e.Notes);
   if(e.Id.HasValue&&!old.Any(x=>x.Id==e.Id&&x.RowVersion==e.RowVersion))throw new StaffDirectoryConflictException("Schedule changed. Refresh and retry.");
   var previous=old.FirstOrDefault(x=>x.Id==e.Id);
   if(previous!=null&&Same(previous,e))continue; // Preserve unchanged legacy assignments.
   if(isDoctor)
   {
    if(e.DoctorId!=null||e.DepartmentId==null||!await db.Departments.AnyAsync(x=>x.Id==e.DepartmentId&&x.IsActive,ct))
     throw new StaffDirectoryRuleException("Select an active department.");
   }
   else if(isNurse)await NurseShiftAssignment.Validate(db,e.DepartmentId,e.DoctorId,ct);
   else if(isReceptionist)
   {
    if(e.DoctorId!=null||e.DepartmentId==null||!await db.Departments.AnyAsync(x=>x.Id==e.DepartmentId&&x.IsActive,ct))
     throw new StaffDirectoryRuleException("Select an active department for reception.");
   }
   else if(e.DepartmentId!=null||e.DoctorId!=null)throw new StaffDirectoryRuleException("Only working hours are required for this role.");
  }
  foreach(var day in entries.GroupBy(x=>x.DayOfWeek))
  {
   var ordered=day.OrderBy(x=>x.StartTime).ToArray();
   for(var i=1;i<ordered.Length;i++)if(ordered[i-1].EndTime>ordered[i].StartTime)throw new StaffDirectoryConflictException("Working hours cannot overlap.");
  }
  if(isDoctor)
  {
   var duties=await db.DoctorDutyAssignments.Where(x=>x.DoctorId==p.Doctor&&x.DutyDate>=DateOnly.FromDateTime(DateTime.UtcNow)).ToListAsync(ct);
   foreach(var duty in duties)
    if(!entries.Any(e=>e.DayOfWeek==(int)duty.DutyDate.DayOfWeek&&e.StartTime<=duty.StartTime&&e.EndTime>=duty.EndTime&&(e.DepartmentId==null||e.DepartmentId==duty.DepartmentId)))
     throw new StaffDirectoryRuleException("Existing future duty would fall outside the proposed weekly schedule.");
  }
  var generic=await db.Set<EmployeeShift>().Where(x=>x.UserId==uid).ToListAsync(ct);
  var clinical=await db.DoctorSchedules.Where(x=>x.DoctorId==p.Doctor&&x.IsActive).ToListAsync(ct);
  var nursing=await db.NurseShifts.Where(x=>x.NurseId==p.Nurse).ToListAsync(ct);
  var notices=new List<HospitalNotification>();
  foreach(var previous in old.Where(x=>!entries.Any(e=>e.Id==x.Id)))
  {
   var g=generic.Find(x=>x.Id==previous.Id);var d=clinical.Find(x=>x.Id==previous.Id);var n=nursing.Find(x=>x.Id==previous.Id);
   var now=DateTime.UtcNow;
   if(g!=null){g.DeletedAt=now;g.UpdatedAt=now;}else if(d!=null){d.DeletedAt=now;d.UpdatedAt=now;}else if(n!=null){n.DeletedAt=now;n.UpdatedAt=now;}else throw new StaffDirectoryConflictException("Schedule changed.");
   notices.Add(ShiftNotifications.Queue(db,uid,previous.Id,previous.DayOfWeek,previous.StartTime,previous.EndTime,previous.DepartmentName,previous.DoctorName,"Removed"));
  }
  foreach(var e in entries)
  {
   var previous=old.FirstOrDefault(x=>x.Id==e.Id);
   if(previous!=null&&Same(previous,e))continue;
   var notes=CleanNotes(e.Notes);var id=e.Id??Guid.NewGuid();
   var g=generic.Find(x=>x.Id==id);var d=clinical.Find(x=>x.Id==id);var n=nursing.Find(x=>x.Id==id);
   if(e.Id is null)
   {
    if(isDoctor){d=new DoctorSchedule{Id=id,DoctorId=p.Doctor!.Value};db.Add(d);}
    else if(isNurse){n=new NurseShift{Id=id,NurseId=p.Nurse!.Value};db.Add(n);}
    else {g=new EmployeeShift{Id=id,UserId=uid};db.Add(g);}
   }
   if(g!=null)
   {
    if(isDoctor||isNurse)throw new StaffDirectoryRuleException("Remove the legacy unassigned shift and add a new clinical shift.");
    g.DepartmentId=e.DepartmentId;g.DayOfWeek=e.DayOfWeek;g.StartTime=e.StartTime;g.EndTime=e.EndTime;g.Notes=notes;g.UpdatedAt=DateTime.UtcNow;
   }
   else if(d!=null){d.DayOfWeek=e.DayOfWeek;d.StartTime=e.StartTime;d.EndTime=e.EndTime;d.DepartmentId=e.DepartmentId;d.Notes=notes;d.UpdatedAt=DateTime.UtcNow;}
   else if(n!=null){n.DayOfWeek=e.DayOfWeek;n.StartTime=e.StartTime;n.EndTime=e.EndTime;n.DepartmentId=e.DepartmentId;n.DoctorId=e.DoctorId;n.Notes=notes;n.UpdatedAt=DateTime.UtcNow;}
   else throw new StaffDirectoryConflictException("Schedule changed.");
   var dep=await db.Departments.Where(x=>x.Id==e.DepartmentId).Select(x=>x.Name).FirstOrDefaultAsync(ct);
   var doc=await (from doctor in db.Doctors join u in db.Users on doctor.UserId equals u.Id where doctor.Id==e.DoctorId select u.FullName).FirstOrDefaultAsync(ct);
   notices.Add(ShiftNotifications.Queue(db,uid,id,e.DayOfWeek,e.StartTime,e.EndTime,dep,doc,previous==null?"Added":"Updated"));
  }
  if(isDoctor)
  {
   var desired=entries.Where(x=>x.DepartmentId.HasValue).Select(x=>x.DepartmentId!.Value).Distinct().ToArray();
   var memberships=await db.DoctorDepartments.Where(x=>x.DoctorId==p.Doctor).ToListAsync(ct);
   foreach(var dep in desired.Where(id=>!memberships.Any(m=>m.DepartmentId==id)))
    db.DoctorDepartments.Add(new DoctorDepartment{DoctorId=p.Doctor!.Value,DepartmentId=dep});
   foreach(var membership in memberships.Where(m=>!desired.Contains(m.DepartmentId)))
   {
    if(await db.NurseShifts.AnyAsync(x=>x.DoctorId==p.Doctor&&x.DepartmentId==membership.DepartmentId,ct))
     throw new StaffDirectoryRuleException("Reassign dependent nurse shifts before removing the doctor's department.");
    if(await db.Admissions.AnyAsync(x=>x.DoctorId==p.Doctor&&x.DepartmentId==membership.DepartmentId&&x.DischargedAtUtc==null,ct))
     throw new StaffDirectoryRuleException("Resolve active admissions before removing the doctor's department.");
    membership.DeletedAt=DateTime.UtcNow;membership.UpdatedAt=membership.DeletedAt;
   }
  }
  if(isNurse)
  {
   var profile=await db.Nurses.SingleAsync(x=>x.Id==p.Nurse,ct);
   var assigned=entries.Where(x=>x.DepartmentId.HasValue).Select(x=>x.DepartmentId!.Value).Distinct().ToArray();
   profile.DepartmentId=assigned.Length==1?assigned[0]:null;
  }
  await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await tx.DisposeAsync();
  foreach(var notice in notices)await ShiftNotifications.Publish(broadcaster,logger,notice,ct);
  return await List(uid,ct);
 }
 private static bool Same(EmployeeShiftDto old,WeeklyShiftEntry e)=>old.DayOfWeek==e.DayOfWeek&&old.StartTime==e.StartTime&&old.EndTime==e.EndTime&&old.DepartmentId==e.DepartmentId&&old.DoctorId==e.DoctorId&&old.Notes==CleanNotes(e.Notes);
}
