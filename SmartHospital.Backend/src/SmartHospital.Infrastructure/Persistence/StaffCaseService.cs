using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class StaffCaseService(HospitalDbContext db,ICurrentUser current,
    INotificationBroadcaster broadcaster,ILogger<StaffCaseService> logger) : IStaffCaseService
{
    private Guid UserId=>current.Id??throw new UnauthorizedAccessException("Sign in first.");
    private bool Admin=>current.IsInRole(StaffRoles.Admin);
    private void RequireAdmin()
    {
        if(!Admin)throw new UnauthorizedAccessException("Only Admin may refer cases or create nurse shifts.");
    }
    private static string Version(byte[] bytes)=>Convert.ToBase64String(bytes);
    private static void Match(byte[] bytes,string value)
    {
        byte[] supplied;
        try{supplied=Convert.FromBase64String(value);}
        catch(FormatException){throw new StaffDirectoryRuleException("Invalid record version.");}
        if(!bytes.SequenceEqual(supplied))throw new StaffDirectoryConflictException("Case changed; refresh first.");
    }
    private static NurseShiftDto Shift(NurseShift x)=>
        new(x.Id,x.NurseId,x.DayOfWeek,x.StartTime,x.EndTime,Version(x.RowVersion));

    private async Task<StaffReferralDto> Map(StaffReferral x,CancellationToken ct)
    {
        var patient=await db.Patients.IgnoreQueryFilters().AsNoTracking()
            .Where(p=>p.Id==x.PatientId).Select(p=>p.FullName).FirstOrDefaultAsync(ct)??"Archived patient";
        var name=await db.Users.AsNoTracking().Where(u=>u.Id==x.AssignedToUserId)
            .Select(u=>u.FullName).FirstOrDefaultAsync(ct)??"Staff member";
        return new(x.Id,x.PatientId,patient,x.AssignedToUserId,name,x.AssigneeRole,
            x.Reason,x.Status,x.TreatmentNotes,x.CreatedAt,x.CompletedAtUtc,Version(x.RowVersion));
    }
    private async Task<StaffReferral> Allowed(Guid id,CancellationToken ct)
    {
        var referral=await db.StaffReferrals.FirstOrDefaultAsync(x=>x.Id==id,ct)
            ??throw new KeyNotFoundException("Referral not found.");
        if(!Admin&&referral.AssignedToUserId!=UserId)
            throw new UnauthorizedAccessException("Only the assigned clinician can open this case.");
        return referral;
    }
    public async Task<IReadOnlyList<StaffReferralDto>> Mine(string status,CancellationToken ct)
    {
        if(!Admin&&!current.IsInRole(StaffRoles.Doctor)&&!current.IsInRole(StaffRoles.Nurse))
            throw new UnauthorizedAccessException("Clinical role required.");
        if(status is not ("All" or "Referred" or "Treated"))
            throw new StaffDirectoryRuleException("Invalid referral status.");
        var id=UserId;
        var query=db.StaffReferrals.AsNoTracking().Where(x=>x.AssignedToUserId==id);
        if(status!="All")query=query.Where(x=>x.Status==status);
        var result=new List<StaffReferralDto>();
        foreach(var x in await query.OrderByDescending(x=>x.CreatedAt).Take(200).ToListAsync(ct))
            result.Add(await Map(x,ct));
        return result;
    }
    public async Task<IReadOnlyList<StaffReferralDto>> All(CancellationToken ct)
    {
        RequireAdmin();
        var result=new List<StaffReferralDto>();
        foreach(var x in await db.StaffReferrals.AsNoTracking()
            .OrderByDescending(x=>x.CreatedAt).Take(200).ToListAsync(ct))
            result.Add(await Map(x,ct));
        return result;
    }
    public async Task<StaffReferralDto> Get(Guid id,CancellationToken ct)
        =>await Map(await Allowed(id,ct),ct);
    public async Task<StaffReferralDto> Assign(CreateStaffReferral request,CancellationToken ct)
    {
        RequireAdmin();
        if(string.IsNullOrWhiteSpace(request.Reason)||request.Reason.Length>1000)
            throw new StaffDirectoryRuleException("Referral reason is required (max 1000 characters).");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        if(!await db.Patients.AnyAsync(x=>x.Id==request.PatientId,ct))
            throw new KeyNotFoundException("Active patient not found.");
        var assignee=await db.Users.FirstOrDefaultAsync(x=>x.Id==request.AssignedToUserId&&x.IsActive,ct)
            ??throw new StaffDirectoryRuleException("Recipient is inactive or missing.");
        var doctor=await db.Doctors.AnyAsync(x=>x.UserId==assignee.Id&&x.IsActive,ct);
        var nurse=await db.Nurses.AnyAsync(x=>x.UserId==assignee.Id&&x.IsActive,ct);
        var role=doctor?"Doctor":nurse?"Nurse":"";
        if(role==""||!await db.UserRoles.AnyAsync(ur=>ur.UserId==assignee.Id&&db.Roles
            .Any(r=>r.Id==ur.RoleId&&r.Name==role)))
            throw new StaffDirectoryRuleException("Recipient must have an active Doctor or Nurse profile and role.");
        var item=new StaffReferral{PatientId=request.PatientId,AssignedToUserId=assignee.Id,
            AssignedByUserId=UserId,AssigneeRole=role,Reason=request.Reason.Trim()};
        db.StaffReferrals.Add(item);
        var notice=new HospitalNotification{RecipientUserId=assignee.Id,Type="CaseReferred",
            Title="New case referred to you",Message="A patient case was assigned to your profile.",
            RelatedEntityId=item.Id,TargetPath=$"/profile?case={item.Id}"};
        db.HospitalNotifications.Add(notice);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);
        try{
            await broadcaster.BroadcastAsync([new NotificationDto(notice.Id,notice.RecipientUserId,
                notice.Type,notice.Title,notice.Message,notice.TargetPath,notice.RelatedEntityId,
                notice.IsRead,notice.CreatedAtUtc)],ct);
        }catch(Exception e){logger.LogWarning(e,"Referral notification is saved but SignalR delivery failed.");}
        return await Map(item,ct);
    }
    public async Task<StaffReferralDto> Complete(Guid id,CompleteStaffReferral request,CancellationToken ct)
    {
        if(string.IsNullOrWhiteSpace(request.TreatmentNotes)||request.TreatmentNotes.Length>2000)
            throw new StaffDirectoryRuleException("Clinical treatment notes are required (max 2000 characters).");
        var item=await Allowed(id,ct);
        if(item.AssignedToUserId!=UserId)
            throw new UnauthorizedAccessException("Only the assigned clinician can record completed care.");
        Match(item.RowVersion,request.RowVersion);
        if(item.Status!="Referred")throw new StaffDirectoryRuleException("Case is already marked treated.");
        item.Status="Treated";item.TreatmentNotes=request.TreatmentNotes.Trim();
        item.CompletedAtUtc=DateTime.UtcNow;item.UpdatedAt=item.CompletedAtUtc;
        await db.SaveChangesAsync(ct);
        return await Map(item,ct);
    }
    public async Task<IReadOnlyList<NurseShiftDto>> NurseShifts(Guid nurseId,CancellationToken ct)
    {
        var nurse=await db.Nurses.FirstOrDefaultAsync(x=>x.Id==nurseId,ct)
            ??throw new KeyNotFoundException("Nurse not found.");
        if(!Admin&&nurse.UserId!=UserId)
            throw new UnauthorizedAccessException("You can only see your own shifts.");
        var rows=await db.NurseShifts.AsNoTracking().Where(x=>x.NurseId==nurseId)
            .OrderBy(x=>x.DayOfWeek).ThenBy(x=>x.StartTime).ToListAsync(ct);
        var result=new List<NurseShiftDto>(); foreach(var row in rows) result.Add(await NurseShiftAssignment.Map(db,row,ct)); return result;
    }
    public async Task<NurseShiftDto> AddNurseShift(CreateNurseShift request,CancellationToken ct)
    {
        RequireAdmin();
        if(request.DayOfWeek is <0 or >6 || request.StartTime>=request.EndTime)
            throw new StaffDirectoryRuleException("Invalid weekday or same-day shift hours.");
        await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,ct);
        var nurse=await db.Nurses.FirstOrDefaultAsync(x=>x.Id==request.NurseId&&x.IsActive,ct)
            ??throw new StaffDirectoryRuleException("Nurse profile inactive or missing.");
        if(!await db.Users.AnyAsync(x=>x.Id==nurse.UserId&&x.IsActive,ct))
            throw new StaffDirectoryRuleException("Nurse account is inactive.");
        if(await db.NurseShifts.AnyAsync(x=>x.NurseId==request.NurseId
            &&x.DayOfWeek==request.DayOfWeek &&x.StartTime<request.EndTime
            &&x.EndTime>request.StartTime,ct))
            throw new StaffDirectoryConflictException("Overlapping nurse shift.");
        await NurseShiftAssignment.Validate(db,request.DepartmentId,request.DoctorId,ct);
        var shift=new NurseShift{NurseId=request.NurseId,DepartmentId=request.DepartmentId,DoctorId=request.DoctorId,DayOfWeek=request.DayOfWeek,
            StartTime=request.StartTime,EndTime=request.EndTime,Notes=EmployeeShiftService.CleanNotes(request.Notes)};
        db.NurseShifts.Add(shift);
        var assignment=await NurseShiftAssignment.Map(db,shift,ct);
        var notice=ShiftNotifications.Queue(db,nurse.UserId,shift.Id,shift.DayOfWeek,shift.StartTime,shift.EndTime,assignment.DepartmentName,assignment.DoctorName);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);
        await ShiftNotifications.Publish(broadcaster,logger,notice,ct);
        return await NurseShiftAssignment.Map(db,shift,ct);
    }
}
