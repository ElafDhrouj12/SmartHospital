using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Patients.Commands;
using SmartHospital.Application.Patients.Queries;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.PatientReaders)]
[Route("api/patients")]
public sealed class PatientsController(ISender sender) : ControllerBase
{
    [HttpPost]
    [Authorize(Roles = StaffRoles.PatientRegistration)]
    public async Task<IActionResult> Create(
        [FromBody] CreatePatientCommand command, CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPost("temporary")]
    [Authorize(Roles = StaffRoles.Nurse)]
    public async Task<IActionResult> CreateTemporary(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CreateTemporaryPatientCommand(), cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpGet("possible-duplicates")]
    [Authorize(Roles = StaffRoles.PatientReaders)]
    public async Task<IActionResult> FindDuplicates(
        [FromQuery] string? fullName, [FromQuery] DateOnly? dateOfBirth,
        [FromQuery] string? phone, [FromQuery] Guid? excludePatientId,
        CancellationToken cancellationToken)
        => Ok(await sender.Send(new FindPossibleDuplicatesQuery(
            fullName, dateOfBirth, phone, excludePatientId), cancellationToken));

    [HttpPut("{id:guid}")]
    [Authorize(Roles = StaffRoles.PatientEditors)]
    public async Task<IActionResult> Update(
        Guid id, [FromBody] UpdatePatientCommand command, CancellationToken cancellationToken)
    {
        if (command.Id != id) return BadRequest(new { error = "Patient ID mismatch." });
        return Ok(await sender.Send(command, cancellationToken));
    }

    [HttpPost("{id:guid}/archive")]
    [Authorize(Roles = StaffRoles.PatientArchivists)]
    public async Task<IActionResult> Archive(
        Guid id, [FromBody] ArchivePatientRequest request, CancellationToken cancellationToken)
    {
        await sender.Send(new ArchivePatientCommand(id, request.RowVersion), cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id, [FromQuery] bool includeArchived = false,
        CancellationToken cancellationToken = default)
    {
        if (includeArchived && !User.IsInRole(StaffRoles.Admin)) return Forbid();
        var result = await sender.Send(new GetPatientByIdQuery(id, includeArchived), cancellationToken);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20, [FromQuery] bool archived = false,
        CancellationToken cancellationToken = default)
    {
        if (archived && !User.IsInRole(StaffRoles.Admin)) return Forbid();
        return Ok(await sender.Send(new SearchPatientsQuery(
            search, page, pageSize, archived), cancellationToken));
    }
}

public sealed record ArchivePatientRequest(string RowVersion);
