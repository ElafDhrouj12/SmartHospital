using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.PatientReaders)]
[Route("api/nurses")]
public sealed class NursesController(ISender sender) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<NurseDto>> List(CancellationToken ct)
        => sender.Send(new GetNurses(), ct);

    [HttpPost]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Create([FromBody] CreateNurseProfile command, CancellationToken ct)
        => Ok(await sender.Send(command, ct));

    [HttpPut("{id:guid}")]
    [Authorize(Roles = StaffRoles.Admin)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateNurseProfile command, CancellationToken ct)
        => id != command.Id ? BadRequest(new { error = "Nurse profile ID mismatch." })
            : Ok(await sender.Send(command, ct));
}
