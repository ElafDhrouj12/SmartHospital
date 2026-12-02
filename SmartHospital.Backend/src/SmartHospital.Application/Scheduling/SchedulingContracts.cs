namespace SmartHospital.Application.Scheduling;

public sealed record ShiftDto(Guid Id,Guid DoctorId,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,bool IsActive,string RowVersion,Guid? DepartmentId=null,string? DepartmentName=null,string? Notes=null);
public sealed record DutyDto(Guid Id,Guid DoctorId,Guid DepartmentId,DateOnly DutyDate,TimeOnly StartTime,TimeOnly EndTime,string DutyType,string RowVersion);
public sealed record CreateShift(Guid DoctorId,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,Guid? DepartmentId=null,string? Notes=null);
public sealed record UpdateShift(Guid DoctorId,Guid Id,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,bool IsActive,string RowVersion,Guid? DepartmentId=null,string? Notes=null);
public sealed record CreateDuty(Guid DoctorId,Guid DepartmentId,DateOnly DutyDate,TimeOnly StartTime,TimeOnly EndTime,string DutyType);
public sealed record AvailabilityDto(Guid DoctorId,DateTime StartUtc,DateTime EndUtc,bool ScheduleEligible,string Reason,bool AppointmentChecksAvailable);
public sealed record SubmitLeave(DateTime StartUtc,DateTime EndUtc,string LeaveType,string Reason);
public sealed record LeaveDto(Guid Id,Guid EmployeeUserId,string EmployeeName,DateTime StartUtc,DateTime EndUtc,string LeaveType,string Reason,string Status,Guid? ReviewedByUserId,DateTime? ReviewedAtUtc,string? ReviewNote,string RowVersion);
public sealed record ReviewLeave(string Decision,string? ReviewNote,string RowVersion);
public sealed record NotificationDto(Guid Id,Guid RecipientUserId,string Type,string Title,string Message,string? TargetPath,Guid? RelatedEntityId,bool IsRead,DateTime CreatedAtUtc);
public sealed record LeaveConflictDto(Guid LeaveRequestId,int DutyConflicts,bool AppointmentChecksAvailable,IReadOnlyList<DutyDto> Duties);

public interface ISchedulingService
{
    Task<IReadOnlyList<ShiftDto>> Shifts(Guid doctorId,CancellationToken ct);
    Task<ShiftDto> AddShift(CreateShift request,CancellationToken ct);
    Task<ShiftDto> UpdateShift(UpdateShift request,CancellationToken ct);
    Task RemoveShift(Guid doctorId,Guid id,string version,CancellationToken ct);
    Task<IReadOnlyList<DutyDto>> Duties(DateOnly? date,CancellationToken ct);
    Task<DutyDto> AddDuty(CreateDuty request,CancellationToken ct);
    Task RemoveDuty(Guid id,string version,CancellationToken ct);
    Task<AvailabilityDto> Availability(Guid doctorId,DateTime startUtc,DateTime endUtc,CancellationToken ct);
    Task<IReadOnlyList<LeaveDto>> LeaveRequests(bool all,CancellationToken ct);
    Task<LeaveDto> SubmitLeave(SubmitLeave request,CancellationToken ct);
    Task<LeaveConflictDto> Conflicts(Guid leaveId,CancellationToken ct);
    Task<LeaveDto> ReviewLeave(Guid id,ReviewLeave review,CancellationToken ct);
    Task<IReadOnlyList<NotificationDto>> Notifications(CancellationToken ct);
    Task MarkNotificationRead(Guid id,CancellationToken ct);
}
public interface INotificationBroadcaster
{
    Task BroadcastAsync(IReadOnlyList<NotificationDto> notifications,CancellationToken ct);
}
public interface IHospitalNotificationService
{
    Task NotifyUser(Guid recipient,string type,string title,string message,string? path,Guid? relatedId,CancellationToken ct);
    Task NotifyAdmins(string type,string title,string message,string? path,Guid? relatedId,Guid? excludeId,CancellationToken ct);
}
