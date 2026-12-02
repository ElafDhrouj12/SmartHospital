using MediatR;
using FluentValidation;

namespace SmartHospital.Application.Scheduling;

public sealed record GetDoctorShifts(Guid DoctorId) : IRequest<IReadOnlyList<ShiftDto>>;
public sealed record CreateDoctorShift(CreateShift Payload) : IRequest<ShiftDto>;
public sealed record ChangeDoctorShift(UpdateShift Payload) : IRequest<ShiftDto>;
public sealed record ArchiveDoctorShift(Guid DoctorId,Guid Id,string RowVersion) : IRequest;
public sealed record GetDoctorAvailability(Guid DoctorId,DateTime StartUtc,DateTime EndUtc) : IRequest<AvailabilityDto>;
public sealed record GetDoctorDuties(DateOnly? Date) : IRequest<IReadOnlyList<DutyDto>>;
public sealed record AssignDoctorDuty(CreateDuty Payload) : IRequest<DutyDto>;
public sealed record CancelDoctorDuty(Guid Id,string RowVersion) : IRequest;
public sealed record GetOwnLeave : IRequest<IReadOnlyList<LeaveDto>>;
public sealed record GetAllLeave : IRequest<IReadOnlyList<LeaveDto>>;
public sealed record SubmitEmployeeLeave(SubmitLeave Payload) : IRequest<LeaveDto>;
public sealed record GetLeaveConflicts(Guid LeaveId) : IRequest<LeaveConflictDto>;
public sealed record DecideEmployeeLeave(Guid Id,ReviewLeave Payload) : IRequest<LeaveDto>;
public sealed record GetOwnNotifications : IRequest<IReadOnlyList<NotificationDto>>;
public sealed record ReadHospitalNotification(Guid Id) : IRequest;

public sealed class GetDoctorShiftsHandler(ISchedulingService service) : IRequestHandler<GetDoctorShifts,IReadOnlyList<ShiftDto>>
{
    public Task<IReadOnlyList<ShiftDto>> Handle(GetDoctorShifts x,CancellationToken ct)=>service.Shifts(x.DoctorId,ct);
}
public sealed class CreateDoctorShiftHandler(ISchedulingService service) : IRequestHandler<CreateDoctorShift,ShiftDto>
{
    public Task<ShiftDto> Handle(CreateDoctorShift x,CancellationToken ct)=>service.AddShift(x.Payload,ct);
}
public sealed class ChangeDoctorShiftHandler(ISchedulingService service) : IRequestHandler<ChangeDoctorShift,ShiftDto>
{
    public Task<ShiftDto> Handle(ChangeDoctorShift x,CancellationToken ct)=>service.UpdateShift(x.Payload,ct);
}
public sealed class ArchiveDoctorShiftHandler(ISchedulingService service) : IRequestHandler<ArchiveDoctorShift>
{
    public Task Handle(ArchiveDoctorShift x,CancellationToken ct)=>service.RemoveShift(x.DoctorId,x.Id,x.RowVersion,ct);
}
public sealed class GetDoctorAvailabilityHandler(ISchedulingService service) : IRequestHandler<GetDoctorAvailability,AvailabilityDto>
{
    public Task<AvailabilityDto> Handle(GetDoctorAvailability x,CancellationToken ct)=>service.Availability(x.DoctorId,x.StartUtc,x.EndUtc,ct);
}
public sealed class GetDoctorDutiesHandler(ISchedulingService service) : IRequestHandler<GetDoctorDuties,IReadOnlyList<DutyDto>>
{
    public Task<IReadOnlyList<DutyDto>> Handle(GetDoctorDuties x,CancellationToken ct)=>service.Duties(x.Date,ct);
}
public sealed class AssignDoctorDutyHandler(ISchedulingService service) : IRequestHandler<AssignDoctorDuty,DutyDto>
{
    public Task<DutyDto> Handle(AssignDoctorDuty x,CancellationToken ct)=>service.AddDuty(x.Payload,ct);
}
public sealed class CancelDoctorDutyHandler(ISchedulingService service) : IRequestHandler<CancelDoctorDuty>
{
    public Task Handle(CancelDoctorDuty x,CancellationToken ct)=>service.RemoveDuty(x.Id,x.RowVersion,ct);
}
public sealed class GetOwnLeaveHandler(ISchedulingService service) : IRequestHandler<GetOwnLeave,IReadOnlyList<LeaveDto>>
{
    public Task<IReadOnlyList<LeaveDto>> Handle(GetOwnLeave x,CancellationToken ct)=>service.LeaveRequests(false,ct);
}
public sealed class GetAllLeaveHandler(ISchedulingService service) : IRequestHandler<GetAllLeave,IReadOnlyList<LeaveDto>>
{
    public Task<IReadOnlyList<LeaveDto>> Handle(GetAllLeave x,CancellationToken ct)=>service.LeaveRequests(true,ct);
}
public sealed class SubmitEmployeeLeaveHandler(ISchedulingService service) : IRequestHandler<SubmitEmployeeLeave,LeaveDto>
{
    public Task<LeaveDto> Handle(SubmitEmployeeLeave x,CancellationToken ct)=>service.SubmitLeave(x.Payload,ct);
}
public sealed class GetLeaveConflictsHandler(ISchedulingService service) : IRequestHandler<GetLeaveConflicts,LeaveConflictDto>
{
    public Task<LeaveConflictDto> Handle(GetLeaveConflicts x,CancellationToken ct)=>service.Conflicts(x.LeaveId,ct);
}
public sealed class DecideEmployeeLeaveHandler(ISchedulingService service) : IRequestHandler<DecideEmployeeLeave,LeaveDto>
{
    public Task<LeaveDto> Handle(DecideEmployeeLeave x,CancellationToken ct)=>service.ReviewLeave(x.Id,x.Payload,ct);
}
public sealed class GetOwnNotificationsHandler(ISchedulingService service) : IRequestHandler<GetOwnNotifications,IReadOnlyList<NotificationDto>>
{
    public Task<IReadOnlyList<NotificationDto>> Handle(GetOwnNotifications x,CancellationToken ct)=>service.Notifications(ct);
}
public sealed class ReadHospitalNotificationHandler(ISchedulingService service) : IRequestHandler<ReadHospitalNotification>
{
    public Task Handle(ReadHospitalNotification x,CancellationToken ct)=>service.MarkNotificationRead(x.Id,ct);
}

public sealed class CreateDoctorShiftValidator : AbstractValidator<CreateDoctorShift>
{
    public CreateDoctorShiftValidator()
    {
        RuleFor(x=>x.Payload.DoctorId).NotEmpty();
        RuleFor(x=>x.Payload.DayOfWeek).InclusiveBetween(0,6);
        RuleFor(x=>x.Payload).Must(x=>x.StartTime<x.EndTime).WithMessage("Shifts must start and end on the same day.");
    }
}
public sealed class AssignDoctorDutyValidator : AbstractValidator<AssignDoctorDuty>
{
    public AssignDoctorDutyValidator()
    {
        RuleFor(x=>x.Payload.DoctorId).NotEmpty();
        RuleFor(x=>x.Payload.DepartmentId).NotEmpty();
        RuleFor(x=>x.Payload).Must(x=>x.StartTime<x.EndTime);
        RuleFor(x=>x.Payload.DutyType).Must(x=>x=="Emergency"||x=="Outpatient");
    }
}
public sealed class SubmitEmployeeLeaveValidator : AbstractValidator<SubmitEmployeeLeave>
{
    public SubmitEmployeeLeaveValidator()
    {
        RuleFor(x=>x.Payload.Reason).NotEmpty().MaximumLength(1000);
        RuleFor(x=>x.Payload).Must(x=>x.StartUtc<x.EndUtc).WithMessage("Leave end must follow start.");
        RuleFor(x=>x.Payload.LeaveType).Must(x=>new[]{"Vacation","SickLeave","Personal","Other"}.Contains(x));
    }
}
