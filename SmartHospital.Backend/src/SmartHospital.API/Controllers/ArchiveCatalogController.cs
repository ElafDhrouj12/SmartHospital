using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Facilities;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.Admin)]
[Route("api/archive-catalog")]
public sealed class ArchiveCatalogController(IArchiveCatalogService archive) : ControllerBase
{
    [HttpGet("{category}")]
    public Task<IReadOnlyList<ArchiveItemDto>> List(string category,CancellationToken ct)
        => archive.ListAsync(category,ct);

    [HttpDelete("{category}/{id:guid}")]
    public async Task<IActionResult> Archive(string category,Guid id,[FromQuery] string? rowVersion,CancellationToken ct)
    {
        await archive.ArchiveAsync(category,id,rowVersion,ct);
        return NoContent();
    }

    [HttpPost("{category}/{id:guid}/restore")]
    public async Task<IActionResult> Restore(string category,Guid id,[FromBody] ArchiveChangeRequest? request,CancellationToken ct)
    {
        await archive.RestoreAsync(category,id,request?.RowVersion,ct);
        return NoContent();
    }
}

public sealed record ArchiveChangeRequest(string? RowVersion);
