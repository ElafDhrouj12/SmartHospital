using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.PatientReaders)]
[Route("api/doctors")]
public sealed class DoctorsController(ISender sender) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DoctorDto>> List(CancellationToken ct)
        => sender.Send(new GetDoctors(), ct);

    [HttpPost]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Create([FromBody] CreateDoctorProfile command, CancellationToken ct)
        => Ok(await sender.Send(command, ct));

    [HttpPut("{id:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateDoctorProfile command, CancellationToken ct)
        => id != command.Id ? BadRequest(new { error = "Doctor profile ID mismatch." })
            : Ok(await sender.Send(command, ct));

    [HttpPost("{id:guid}/departments/{departmentId:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Assign(Guid id, Guid departmentId, CancellationToken ct)
        => Ok(await sender.Send(new AssignDoctorDepartment(id, departmentId), ct));

    [HttpDelete("{id:guid}/departments/{departmentId:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Unassign(Guid id, Guid departmentId, CancellationToken ct)
        => Ok(await sender.Send(new RemoveDoctorDepartment(id, departmentId), ct));
}
