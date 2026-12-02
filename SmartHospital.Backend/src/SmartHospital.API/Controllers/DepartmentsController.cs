using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.PatientReaders)]
[Route("api/departments")]
public sealed class DepartmentsController(ISender sender) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DepartmentDto>> List(CancellationToken ct)
        => sender.Send(new GetDepartments(), ct);

    [HttpPost]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Create([FromBody] CreateDepartment command, CancellationToken ct)
        => Ok(await sender.Send(command, ct));

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Delete(Guid id,[FromQuery] string rowVersion,CancellationToken ct)
    {
        await sender.Send(new DeleteDepartment(id,rowVersion),ct);
        return NoContent();
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateDepartment command, CancellationToken ct)
        => id != command.Id ? BadRequest(new { error = "Department ID mismatch." })
            : Ok(await sender.Send(command, ct));
}
