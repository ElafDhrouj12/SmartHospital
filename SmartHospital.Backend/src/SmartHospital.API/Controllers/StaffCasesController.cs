using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize]
[Route("api/staff-cases")]
public sealed class StaffCasesController(IStaffCaseService service) : ControllerBase
{
    [HttpGet("mine")]
    [Authorize(Roles=StaffRoles.Doctor+","+StaffRoles.Nurse+","+StaffRoles.Admin)]
    public Task<IReadOnlyList<StaffReferralDto>> Mine([FromQuery]string status="All",CancellationToken ct=default)
        =>service.Mine(status,ct);

    [HttpGet]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<IReadOnlyList<StaffReferralDto>> All(CancellationToken ct)
        =>service.All(ct);

    [HttpGet("{id:guid}")]
    public Task<StaffReferralDto> Get(Guid id,CancellationToken ct)
        =>service.Get(id,ct);

    [HttpPost]
    [Authorize(Roles=StaffRoles.Admin)]
    public Task<StaffReferralDto> Assign(CreateStaffReferral request,CancellationToken ct)
        =>service.Assign(request,ct);

    [HttpPost("{id:guid}/complete")]
    [Authorize(Roles=StaffRoles.Doctor+","+StaffRoles.Nurse)]
    public Task<StaffReferralDto> Complete(Guid id,CompleteStaffReferral request,CancellationToken ct)
        =>service.Complete(id,request,ct);

    [HttpGet("nurses/{nurseId:guid}/shifts")]
    [Authorize(Roles=StaffRoles.Nurse+","+StaffRoles.Admin)]
    public Task<IReadOnlyList<NurseShiftDto>> NurseShifts(Guid nurseId,CancellationToken ct)
        =>service.NurseShifts(nurseId,ct);


}
