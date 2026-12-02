using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;
internal static class NurseShiftAssignment
{
 public static async Task Validate(HospitalDbContext db, Guid? departmentId, Guid? doctorId, CancellationToken ct)
 {
  if(departmentId is null || doctorId is null)
   throw new StaffDirectoryRuleException("Select a department and supervising doctor for the nurse shift.");
  if(!await db.Departments.AnyAsync(x=>x.Id==departmentId&&x.IsActive,ct))
   throw new StaffDirectoryRuleException("Select an active department.");
  if(!await db.Doctors.AnyAsync(x=>x.Id==doctorId&&x.IsActive&&db.Users.Any(u=>u.Id==x.UserId&&u.IsActive),ct) ||
     !await db.DoctorSchedules.AnyAsync(x=>x.DoctorId==doctorId&&x.DepartmentId==departmentId&&x.IsActive,ct))
   throw new StaffDirectoryRuleException("The supervising doctor must be active and assigned to the selected department.");
 }
 public static async Task<NurseShiftDto> Map(HospitalDbContext db,NurseShift x,CancellationToken ct)
 {
  var department=await db.Departments.IgnoreQueryFilters().Where(d=>d.Id==x.DepartmentId).Select(d=>d.Name).FirstOrDefaultAsync(ct);
  var doctor=await (from d in db.Doctors.IgnoreQueryFilters() join u in db.Users on d.UserId equals u.Id where d.Id==x.DoctorId select u.FullName).FirstOrDefaultAsync(ct);
  return new(x.Id,x.NurseId,x.DayOfWeek,x.StartTime,x.EndTime,Convert.ToBase64String(x.RowVersion),x.DepartmentId,department,x.DoctorId,doctor,x.Notes);
 }
}
