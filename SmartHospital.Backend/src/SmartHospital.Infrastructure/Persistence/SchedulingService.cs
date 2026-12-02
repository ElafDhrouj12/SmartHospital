using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class SchedulingService(HospitalDbContext db,ICurrentUser current,
    INotificationBroadcaster broadcaster,ILogger<SchedulingService> log) : ISchedulingService
{
    private Guid UserId => current.Id ?? throw new UnauthorizedAccessException("Sign in first.");
    private bool Admin => current.IsInRole(StaffRoles.Admin);
    private static string V(byte[] value) => Convert.ToBase64String(value);
    private static void Check(byte[] actual,string expected)
    {
        byte[] candidate;
        try{candidate=Convert.FromBase64String(expected);}
        catch(FormatException){throw new StaffDirectoryRuleException("Invalid record version.");}
        if(!actual.SequenceEqual(candidate))throw new StaffDirectoryConflictException("Record changed. Refresh and retry.");
    }
    private void RequireAdmin()
    {
        if(!Admin)throw new UnauthorizedAccessException("Only Admin may manage shifts, duty, and leave approvals.");
    }
    private async Task<Doctor> Doctor(Guid id,CancellationToken ct)
        => await db.Doctors.FirstOrDefaultAsync(x=>x.Id==id,ct)
        ?? throw new KeyNotFoundException("Doctor not found.");
    private async Task EnsureDoctorAccess(Guid id,CancellationToken ct)
    {
        if(Admin)return;
        if(!await db.Doctors.AnyAsync(x=>x.Id==id && x.UserId==UserId,ct))
            throw new UnauthorizedAccessException("You can only inspect your own schedule.");
    }
    private static void TimeRange(TimeOnly start,TimeOnly end)
    {
        if(start>=end)throw new StaffDirectoryRuleException("The shift must end later on the same day.");
    }
    private static void DateRange(DateTime start,DateTime end)
    {
        if(start.Kind!=DateTimeKind.Utc||end.Kind!=DateTimeKind.Utc||start>=end)
            throw new StaffDirectoryRuleException("Provide valid UTC start and end instants.");
    }
    private async Task<ShiftDto> Shift(DoctorSchedule x,CancellationToken ct)=>new(x.Id,x.DoctorId,x.DayOfWeek,x.StartTime,x.EndTime,x.IsActive,V(x.RowVersion),x.DepartmentId,await db.Departments.IgnoreQueryFilters().Where(d=>d.Id==x.DepartmentId).Select(d=>d.Name).FirstOrDefaultAsync(ct),x.Notes);
    private async Task<string> ValidateShiftDepartment(Guid doctorId,Guid? departmentId,CancellationToken ct)
    {
        if(departmentId is null)throw new StaffDirectoryRuleException("Select a department for the doctor shift.");
        var name=await db.Departments.Where(x=>x.Id==departmentId&&x.IsActive).Select(x=>x.Name).FirstOrDefaultAsync(ct);
        if(name is null||!await db.DoctorDepartments.AnyAsync(x=>x.DoctorId==doctorId&&x.DepartmentId==departmentId,ct))
            throw new StaffDirectoryRuleException("Doctor must belong to the selected active department.");
        return name;
    }
    private static DutyDto Duty(DoctorDutyAssignment x)=>new(x.Id,x.DoctorId,x.DepartmentId,x.DutyDate,x.StartTime,x.EndTime,x.DutyType,V(x.RowVersion));
    private static NotificationDto Notice(HospitalNotification n)=>new(n.Id,n.RecipientUserId,n.Type,n.Title,n.Message,n.TargetPath,n.RelatedEntityId,n.IsRead,n.CreatedAtUtc);
    private async Task SendBestEffort(IReadOnlyList<HospitalNotification> saved,CancellationToken ct)
    {
        try{await broadcaster.BroadcastAsync(saved.Select(Notice).ToArray(),ct);}
        catch(Exception e){log.LogWarning(e,"Real-time notification delivery failed; persisted inbox retains notification.");}
    }
    private async Task<List<HospitalNotification>> QueueAdmins(string type,string title,string text,string path,Guid id,Guid? excluded,CancellationToken ct)
    {
        var role=await db.Roles.FirstAsync(x=>x.Name==StaffRoles.Admin,ct);
        var ids=await (from u in db.Users join link in db.UserRoles on u.Id equals link.UserId
            where link.RoleId==role.Id && u.IsActive && u.Id!=excluded select u.Id).Distinct().ToListAsync(ct);
        var notifications=ids.Select(recipient=>new HospitalNotification{
            RecipientUserId=recipient,Type=type,Title=title,Message=text,TargetPath=path,RelatedEntityId=id}).ToList();
        db.HospitalNotifications.AddRange(notifications);
        return notifications;
    }

    public async Task<IReadOnlyList<ShiftDto>> Shifts(Guid doctorId,CancellationToken ct)
    {
        await EnsureDoctorAccess(doctorId,ct);
        var rows=await db.DoctorSchedules.AsNoTracking().Where(x=>x.DoctorId==doctorId)
            .OrderBy(x=>x.DayOfWeek).ThenBy(x=>x.StartTime).ToListAsync(ct);
        var result=new List<ShiftDto>();foreach(var row in rows)result.Add(await Shift(row,ct));return result;
    }
    public async Task<ShiftDto> AddShift(CreateShift request,CancellationToken ct)
    {
        RequireAdmin();TimeRange(request.StartTime,request.EndTime);
        if(request.DayOfWeek is <0 or >6)throw new StaffDirectoryRuleException("Day must be 0 (Sunday) through 6.");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        var doctor=await Doctor(request.DoctorId,ct);
        var user=await db.Users.FirstAsync(x=>x.Id==doctor.UserId,ct);
        if(!doctor.IsActive||!user.IsActive)throw new StaffDirectoryRuleException("Doctor account/profile is inactive.");
        if(await db.DoctorSchedules.AnyAsync(x=>x.DoctorId==doctor.Id && x.DayOfWeek==request.DayOfWeek
            && x.IsActive && x.StartTime<request.EndTime && x.EndTime>request.StartTime,ct))
            throw new StaffDirectoryConflictException("This doctor already has an overlapping working shift.");
        var department=await ValidateShiftDepartment(doctor.Id,request.DepartmentId,ct);
        var shift=new DoctorSchedule{DoctorId=request.DoctorId,DepartmentId=request.DepartmentId,DayOfWeek=request.DayOfWeek,
            StartTime=request.StartTime,EndTime=request.EndTime,Notes=EmployeeShiftService.CleanNotes(request.Notes)};
        db.DoctorSchedules.Add(shift);
        var notice=ShiftNotifications.Queue(db,doctor.UserId,shift.Id,shift.DayOfWeek,shift.StartTime,shift.EndTime,department);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await SendBestEffort([notice],ct);
        return await Shift(shift,ct);
    }
    public async Task<ShiftDto> UpdateShift(UpdateShift request,CancellationToken ct)
    {
        RequireAdmin();TimeRange(request.StartTime,request.EndTime);
        if(request.DayOfWeek is <0 or >6)throw new StaffDirectoryRuleException("Invalid weekday.");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        var shift=await db.DoctorSchedules.FirstOrDefaultAsync(x=>x.Id==request.Id && x.DoctorId==request.DoctorId,ct)
            ??throw new KeyNotFoundException("Shift not found.");
        Check(shift.RowVersion,request.RowVersion);
        await ValidateShiftDepartment(request.DoctorId,request.DepartmentId,ct);
        if(request.IsActive && await db.DoctorSchedules.AnyAsync(x=>x.Id!=shift.Id&&x.DoctorId==shift.DoctorId
            && x.DayOfWeek==request.DayOfWeek && x.IsActive&&x.StartTime<request.EndTime&&x.EndTime>request.StartTime,ct))
            throw new StaffDirectoryConflictException("Working shifts cannot overlap.");
        // Do not invalidate a current or future duty assignment while changing recurring hours.
        var duties=await db.DoctorDutyAssignments.Where(x=>x.DoctorId==request.DoctorId
            && x.DutyDate>=DateOnly.FromDateTime(DateTime.UtcNow)).ToListAsync(ct);
        foreach(var duty in duties.Where(x=>(int)x.DutyDate.DayOfWeek==shift.DayOfWeek)){
            var other=await db.DoctorSchedules.AnyAsync(x=>x.Id!=shift.Id&&x.DoctorId==shift.DoctorId
                && x.DayOfWeek==(int)duty.DutyDate.DayOfWeek&&x.IsActive&&(x.DepartmentId==null||x.DepartmentId==duty.DepartmentId)
                && x.StartTime<=duty.StartTime&&x.EndTime>=duty.EndTime,ct);
            if(!other && (!request.IsActive||request.DayOfWeek!=(int)duty.DutyDate.DayOfWeek
                ||request.DepartmentId!=duty.DepartmentId||request.StartTime>duty.StartTime||request.EndTime<duty.EndTime))
                throw new StaffDirectoryRuleException("Existing future duty would fall outside the changed shift.");
        }
        shift.DepartmentId=request.DepartmentId;shift.DayOfWeek=request.DayOfWeek;shift.StartTime=request.StartTime;shift.EndTime=request.EndTime;
        shift.IsActive=request.IsActive;shift.Notes=EmployeeShiftService.CleanNotes(request.Notes);shift.UpdatedAt=DateTime.UtcNow;
        var recipient=(await Doctor(shift.DoctorId,ct)).UserId;
        var notice=ShiftNotifications.Queue(db,recipient,shift.Id,shift.DayOfWeek,shift.StartTime,shift.EndTime,(await Shift(shift,ct)).DepartmentName,action:"Updated");
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);await SendBestEffort([notice],ct);return await Shift(shift,ct);
    }
    public async Task RemoveShift(Guid doctorId,Guid id,string version,CancellationToken ct)
    {
        RequireAdmin();
        var shift=await db.DoctorSchedules.FirstOrDefaultAsync(x=>x.DoctorId==doctorId&&x.Id==id,ct)
            ??throw new KeyNotFoundException("Shift not found.");
        Check(shift.RowVersion,version);
        var future=(await db.DoctorDutyAssignments.AsNoTracking()
            .Where(x=>x.DoctorId==doctorId&&x.DutyDate>=DateOnly.FromDateTime(DateTime.UtcNow))
            .ToListAsync(ct)).Where(x=>(int)x.DutyDate.DayOfWeek==shift.DayOfWeek);
        foreach(var duty in future)
            if(shift.StartTime<=duty.StartTime&&shift.EndTime>=duty.EndTime
                && !await db.DoctorSchedules.AnyAsync(x=>x.Id!=shift.Id&&x.DoctorId==doctorId
                && x.DayOfWeek==shift.DayOfWeek&&x.IsActive&&(x.DepartmentId==null||x.DepartmentId==duty.DepartmentId)&&x.StartTime<=duty.StartTime&&x.EndTime>=duty.EndTime,ct))
                throw new StaffDirectoryRuleException("Remove or move future duty assignments before deleting this shift.");
        shift.DeletedAt=DateTime.UtcNow;shift.UpdatedAt=shift.DeletedAt;
        var notice=ShiftNotifications.Queue(db,(await Doctor(doctorId,ct)).UserId,shift.Id,shift.DayOfWeek,shift.StartTime,shift.EndTime,(await Shift(shift,ct)).DepartmentName,action:"Removed");
        await db.SaveChangesAsync(ct);await SendBestEffort([notice],ct);
    }
    public async Task<IReadOnlyList<DutyDto>> Duties(DateOnly? date,CancellationToken ct)
    {
        if(current.Id is null)throw new UnauthorizedAccessException("Sign in first.");
        var query=db.DoctorDutyAssignments.AsNoTracking().AsQueryable();
        if(date!=null)query=query.Where(x=>x.DutyDate==date);
        if(!Admin){
            var uid=UserId;
            query=query.Where(x=>db.Doctors.Any(d=>d.Id==x.DoctorId&&d.UserId==uid));
        }
        return (await query.OrderBy(x=>x.DutyDate).ThenBy(x=>x.StartTime).ToListAsync(ct)).Select(Duty).ToArray();
    }
    public async Task<DutyDto> AddDuty(CreateDuty request,CancellationToken ct)
    {
        RequireAdmin();TimeRange(request.StartTime,request.EndTime);
        if(request.DutyType is not ("Emergency" or "Outpatient"))
            throw new StaffDirectoryRuleException("DutyType must be Emergency or Outpatient.");
        if(request.DutyDate<DateOnly.FromDateTime(DateTime.UtcNow))
            throw new StaffDirectoryRuleException("Cannot create a duty in the past.");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        var doctor=await Doctor(request.DoctorId,ct);
        var user=await db.Users.FirstAsync(x=>x.Id==doctor.UserId,ct);
        if(!doctor.IsActive||!user.IsActive)throw new StaffDirectoryRuleException("Doctor inactive.");
        if(!await db.Departments.AnyAsync(x=>x.Id==request.DepartmentId&&x.IsActive,ct)
           || !await db.DoctorDepartments.AnyAsync(x=>x.DoctorId==doctor.Id&&x.DepartmentId==request.DepartmentId,ct))
            throw new StaffDirectoryRuleException("Doctor must be assigned to the active department.");
        if(!await db.DoctorSchedules.AnyAsync(x=>x.DoctorId==doctor.Id&&x.IsActive
            &&(x.DepartmentId==null||x.DepartmentId==request.DepartmentId)&&x.DayOfWeek==(int)request.DutyDate.DayOfWeek&&x.StartTime<=request.StartTime&&x.EndTime>=request.EndTime,ct))
            throw new StaffDirectoryRuleException("Duty must fit completely within one regular working shift.");
        if(await db.DoctorDutyAssignments.AnyAsync(x=>x.DoctorId==doctor.Id&&x.DutyDate==request.DutyDate
            &&x.StartTime<request.EndTime&&x.EndTime>request.StartTime,ct))
            throw new StaffDirectoryConflictException("Doctor duty assignments cannot overlap.");
        var start=DateTime.SpecifyKind(request.DutyDate.ToDateTime(request.StartTime),DateTimeKind.Utc);
        var end=DateTime.SpecifyKind(request.DutyDate.ToDateTime(request.EndTime),DateTimeKind.Utc);
        if(await db.EmployeeLeaveRequests.AnyAsync(x=>x.EmployeeUserId==doctor.UserId&&x.Status=="Approved"
            &&x.StartUtc<end&&x.EndUtc>start,ct))
            throw new StaffDirectoryConflictException("Doctor has approved leave during the duty.");
        var duty=new DoctorDutyAssignment{DoctorId=doctor.Id,DepartmentId=request.DepartmentId,
            DutyDate=request.DutyDate,StartTime=request.StartTime,EndTime=request.EndTime,DutyType=request.DutyType};
        db.DoctorDutyAssignments.Add(duty);await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return Duty(duty);
    }
    public async Task RemoveDuty(Guid id,string version,CancellationToken ct)
    {
        RequireAdmin();
        var duty=await db.DoctorDutyAssignments.FirstOrDefaultAsync(x=>x.Id==id,ct)
            ??throw new KeyNotFoundException("Duty not found.");
        Check(duty.RowVersion,version);duty.DeletedAt=DateTime.UtcNow;duty.UpdatedAt=duty.DeletedAt;
        await db.SaveChangesAsync(ct);
    }
    public async Task<AvailabilityDto> Availability(Guid doctorId,DateTime startUtc,DateTime endUtc,CancellationToken ct)
    {
        await EnsureDoctorAccess(doctorId,ct);DateRange(startUtc,endUtc);
        var doctor=await Doctor(doctorId,ct);
        var user=await db.Users.FirstAsync(x=>x.Id==doctor.UserId,ct);
        string reason="Eligible by current schedules; appointment and clinical-work conflict checks are not yet implemented.";
        bool eligible=doctor.IsActive&&user.IsActive;
        if(!eligible)reason="Doctor account or clinical profile is inactive.";
        if(eligible && (startUtc.Date!=endUtc.Date || (int)startUtc.DayOfWeek is <0 or >6
            || !await db.DoctorSchedules.AnyAsync(x=>x.DoctorId==doctorId&&x.IsActive
              &&x.DayOfWeek==(int)startUtc.DayOfWeek&&x.StartTime<=TimeOnly.FromDateTime(startUtc)
              &&x.EndTime>=TimeOnly.FromDateTime(endUtc),ct))){
            eligible=false;reason="Outside a single scheduled working shift.";
        }
        if(eligible&&await db.EmployeeLeaveRequests.AnyAsync(x=>x.EmployeeUserId==doctor.UserId
            &&x.Status=="Approved"&&x.StartUtc<endUtc&&x.EndUtc>startUtc,ct)){
            eligible=false;reason="Approved leave covers this period.";
        }
        return new AvailabilityDto(doctorId,startUtc,endUtc,eligible,reason,false);
    }

    private async Task<LeaveDto> AsLeave(EmployeeLeaveRequest leave,CancellationToken ct)
    {
        var name=await db.Users.Where(x=>x.Id==leave.EmployeeUserId).Select(x=>x.FullName).FirstAsync(ct);
        return new LeaveDto(leave.Id,leave.EmployeeUserId,name,leave.StartUtc,leave.EndUtc,leave.LeaveType,
            leave.Reason,leave.Status,leave.ReviewedByUserId,leave.ReviewedAtUtc,leave.ReviewNote,V(leave.RowVersion));
    }
    public async Task<IReadOnlyList<LeaveDto>> LeaveRequests(bool all,CancellationToken ct)
    {
        if(all)RequireAdmin();
        var userId=UserId;
        var query=db.EmployeeLeaveRequests.AsNoTracking().AsQueryable();
        if(!all)query=query.Where(x=>x.EmployeeUserId==userId);
        var leaves=await query.OrderByDescending(x=>x.CreatedAt).Take(250).ToListAsync(ct);
        var result=new List<LeaveDto>();
        foreach(var leave in leaves)result.Add(await AsLeave(leave,ct));
        return result;
    }
    public async Task<LeaveDto> SubmitLeave(SubmitLeave request,CancellationToken ct)
    {
        var id=UserId;DateRange(request.StartUtc,request.EndUtc);
        if(request.StartUtc<DateTime.UtcNow.AddMinutes(-1))
            throw new StaffDirectoryRuleException("Leave must start in the future.");
        if(request.EndUtc-request.StartUtc>TimeSpan.FromDays(366))
            throw new StaffDirectoryRuleException("Leave cannot exceed one year.");
        if(request.LeaveType is not ("Vacation" or "SickLeave" or "Personal" or "Other"))
            throw new StaffDirectoryRuleException("Invalid leave type.");
        if(string.IsNullOrWhiteSpace(request.Reason)||request.Reason.Trim().Length>1000)
            throw new StaffDirectoryRuleException("Leave reason is required (max 1000 characters).");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        if(await db.EmployeeLeaveRequests.AnyAsync(x=>x.EmployeeUserId==id
            &&(x.Status=="Pending"||x.Status=="Approved")&&x.StartUtc<request.EndUtc&&x.EndUtc>request.StartUtc,ct))
            throw new StaffDirectoryConflictException("Overlapping pending/approved leave request already exists.");
        var leave=new EmployeeLeaveRequest{EmployeeUserId=id,StartUtc=request.StartUtc,EndUtc=request.EndUtc,
            LeaveType=request.LeaveType,Reason=request.Reason.Trim()};
        db.EmployeeLeaveRequests.Add(leave);
        var conflict=await ConflictsInternal(leave,ct);
        var notifications=await QueueAdmins(conflict.DutyConflicts>0?"LeaveConflict":"LeaveRequested",
            conflict.DutyConflicts>0?"Leave request has scheduling conflicts":"Leave request requires review",
            conflict.DutyConflicts>0
                ? $"Employee leave overlaps {conflict.DutyConflicts} assigned duty shift(s). Open the request to resolve them. Appointment checks await the future booking module."
                : "An employee submitted a leave request. Appointment checks are not yet available.",
            $"/leave?request={leave.Id}",leave.Id,id,ct);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);
        await SendBestEffort(notifications,ct);
        return await AsLeave(leave,ct);
    }
    private async Task<LeaveConflictDto> ConflictsInternal(EmployeeLeaveRequest leave,CancellationToken ct)
    {
        var doctorIds=await db.Doctors.Where(x=>x.UserId==leave.EmployeeUserId).Select(x=>x.Id).ToArrayAsync(ct);
        var startDate=DateOnly.FromDateTime(leave.StartUtc);
        var endDate=DateOnly.FromDateTime(leave.EndUtc);
        var candidates=await db.DoctorDutyAssignments.AsNoTracking()
            .Where(x=>doctorIds.Contains(x.DoctorId)&&x.DutyDate>=startDate&&x.DutyDate<=endDate).ToListAsync(ct);
        var overlap=candidates.Where(x=>{
            var start=DateTime.SpecifyKind(x.DutyDate.ToDateTime(x.StartTime),DateTimeKind.Utc);
            var end=DateTime.SpecifyKind(x.DutyDate.ToDateTime(x.EndTime),DateTimeKind.Utc);
            return start<leave.EndUtc && end>leave.StartUtc;
        }).Select(Duty).ToArray();
        return new LeaveConflictDto(leave.Id,overlap.Length,false,overlap);
    }
    public async Task<LeaveConflictDto> Conflicts(Guid leaveId,CancellationToken ct)
    {
        RequireAdmin();
        var leave=await db.EmployeeLeaveRequests.FirstOrDefaultAsync(x=>x.Id==leaveId,ct)
            ??throw new KeyNotFoundException("Leave request not found.");
        return await ConflictsInternal(leave,ct);
    }
    public async Task<LeaveDto> ReviewLeave(Guid id,ReviewLeave review,CancellationToken ct)
    {
        RequireAdmin();
        if(review.Decision is not ("Approved" or "Rejected"))
            throw new StaffDirectoryRuleException("Decision must be Approved or Rejected.");
        if(review.ReviewNote?.Length>1000)throw new StaffDirectoryRuleException("Review note too long.");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        var leave=await db.EmployeeLeaveRequests.FirstOrDefaultAsync(x=>x.Id==id,ct)
            ??throw new KeyNotFoundException("Leave request not found.");
        Check(leave.RowVersion,review.RowVersion);
        if(leave.Status!="Pending")throw new StaffDirectoryRuleException("Only Pending requests can be reviewed.");
        if(leave.EmployeeUserId==UserId)throw new StaffDirectoryRuleException("Admins cannot approve or reject their own leave.");
        if(review.Decision=="Approved"){
            var conflicts=await ConflictsInternal(leave,ct);
            if(conflicts.DutyConflicts>0)
                throw new StaffDirectoryConflictException("Leave overlaps assigned duties. Reassign/cancel these duties first.");
            // Appointment module does not exist yet. Do not claim appointment conflicts were verified.
        }
        leave.Status=review.Decision;leave.ReviewedByUserId=UserId;
        leave.ReviewedAtUtc=DateTime.UtcNow;leave.ReviewNote=review.ReviewNote?.Trim();
        leave.UpdatedAt=DateTime.UtcNow;
        var notification=new HospitalNotification{RecipientUserId=leave.EmployeeUserId,
            Type="Leave"+review.Decision,Title="Leave request "+review.Decision.ToLowerInvariant(),
            Message="Your leave request has been "+review.Decision.ToLowerInvariant()+".",
            TargetPath="/leave",RelatedEntityId=leave.Id};
        db.HospitalNotifications.Add(notification);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);
        await SendBestEffort([notification],ct);
        return await AsLeave(leave,ct);
    }
    public async Task<IReadOnlyList<NotificationDto>> Notifications(CancellationToken ct)
    {
        var uid=UserId;
        return (await db.HospitalNotifications.AsNoTracking().Where(x=>x.RecipientUserId==uid)
            .OrderByDescending(x=>x.CreatedAtUtc).Take(100).ToListAsync(ct)).Select(Notice).ToArray();
    }
    public async Task MarkNotificationRead(Guid id,CancellationToken ct)
    {
        var uid=UserId;
        var item=await db.HospitalNotifications.FirstOrDefaultAsync(x=>x.Id==id&&x.RecipientUserId==uid,ct)
            ??throw new KeyNotFoundException("Notification not found.");
        item.IsRead=true;item.ReadAtUtc=DateTime.UtcNow;await db.SaveChangesAsync(ct);
    }
}
