using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize]
[Route("api/scheduling")]
public sealed class SchedulingController(ISender sender) : ControllerBase
{
    [HttpGet("doctors/{doctorId:guid}/shifts")]
    public Task<IReadOnlyList<ShiftDto>> Shifts(Guid doctorId,CancellationToken ct)
        => sender.Send(new GetDoctorShifts(doctorId),ct);

    [HttpGet("doctors/{doctorId:guid}/availability")]
    public Task<AvailabilityDto> Availability(Guid doctorId,DateTime startUtc,DateTime endUtc,CancellationToken ct)
        => sender.Send(new GetDoctorAvailability(doctorId,startUtc,endUtc),ct);

    [HttpGet("duties")]
    public Task<IReadOnlyList<DutyDto>> Duties([FromQuery]DateOnly? date,CancellationToken ct)
        => sender.Send(new GetDoctorDuties(date),ct);

    [HttpPost("duties")]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<DutyDto> AddDuty(CreateDuty request,CancellationToken ct)
        => sender.Send(new AssignDoctorDuty(request),ct);

    [HttpDelete("duties/{id:guid}")]
    [Authorize(Roles=StaffRoles.Admin)]
    public async Task<IActionResult> RemoveDuty(Guid id,[FromQuery]string rowVersion,CancellationToken ct)
    {await sender.Send(new CancelDoctorDuty(id,rowVersion),ct);return NoContent();}

    [HttpGet("leave")]
    public Task<IReadOnlyList<LeaveDto>> MyLeave(CancellationToken ct)
        => sender.Send(new GetOwnLeave(),ct);

    [HttpGet("leave/admin")]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<IReadOnlyList<LeaveDto>> AllLeave(CancellationToken ct)
        => sender.Send(new GetAllLeave(),ct);

    [HttpPost("leave")]
    public Task<LeaveDto> SubmitLeave(SubmitLeave request,CancellationToken ct)
        => sender.Send(new SubmitEmployeeLeave(request),ct);

    [HttpGet("leave/{id:guid}/conflicts")]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<LeaveConflictDto> Conflicts(Guid id,CancellationToken ct)
        => sender.Send(new GetLeaveConflicts(id),ct);

    [HttpPost("leave/{id:guid}/review")]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<LeaveDto> Review(Guid id,ReviewLeave request,CancellationToken ct)
        => sender.Send(new DecideEmployeeLeave(id,request),ct);

    [HttpGet("notifications")]
    public Task<IReadOnlyList<NotificationDto>> Notifications(CancellationToken ct)
        => sender.Send(new GetOwnNotifications(),ct);

    [HttpPost("notifications/{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id,CancellationToken ct)
    {await sender.Send(new ReadHospitalNotification(id),ct);return NoContent();}
}
