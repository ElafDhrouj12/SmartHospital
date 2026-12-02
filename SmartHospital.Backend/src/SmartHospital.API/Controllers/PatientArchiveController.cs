using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Patients.Commands;
using SmartHospital.Application.Patients.Queries;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.Admin)]
[Route("api/archive/patients")]
public sealed class PatientArchiveController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Search(
        [FromQuery] string? search, [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20, CancellationToken cancellationToken = default)
        => Ok(await sender.Send(new SearchPatientsQuery(search, page, pageSize, Archived: true), cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetPatientByIdQuery(id, IncludeArchived: true), cancellationToken);
        return result is { IsArchived: true } ? Ok(result) : NotFound();
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id,
        [FromBody] UpdateArchivedPatientCommand command, CancellationToken cancellationToken)
    {
        if (id != command.Id) return BadRequest(new { error = "Patient ID mismatch." });
        return Ok(await sender.Send(command, cancellationToken));
    }

    [HttpPost("{id:guid}/restore")]
    public async Task<IActionResult> Restore(Guid id,
        [FromBody] RestoreArchivedPatientRequest request, CancellationToken cancellationToken)
        => Ok(await sender.Send(new RestoreArchivedPatientCommand(id,
            request.RowVersion, request.ConfirmPossibleDuplicate), cancellationToken));
}

public sealed record RestoreArchivedPatientRequest(string RowVersion,
    bool ConfirmPossibleDuplicate = false);
