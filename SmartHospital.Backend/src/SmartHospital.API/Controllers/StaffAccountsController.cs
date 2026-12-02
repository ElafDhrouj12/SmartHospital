using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles = StaffRoles.Admin)]
[Route("api/staff")]
public sealed class StaffAccountsController(ISender sender, IStaffProfileService profiles) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<StaffAccountDto>> List([FromQuery] string? search, CancellationToken ct)
        => sender.Send(new GetStaffAccounts(search), ct);

    [HttpGet("{id:guid}/profile")]
    public Task<StaffProfileDto> Profile(Guid id,CancellationToken ct)=>profiles.Get(id,ct);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStaffAccount command, CancellationToken ct)
    {
        var created = await sender.Send(command, ct);
        return Created($"/api/staff/{created.Id}", created);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStaffAccount command, CancellationToken ct)
        => id != command.Id ? BadRequest(new { error = "Staff account ID mismatch." })
            : Ok(await sender.Send(command, ct));

    [HttpPut("{id:guid}/role")]
    public async Task<IActionResult> ChangeRole(Guid id, [FromBody] ChangeStaffRole command, CancellationToken ct)
        => id != command.Id ? BadRequest(new { error = "Staff account ID mismatch." })
            : Ok(await sender.Send(command, ct));

    [HttpPost("{id:guid}/reset-password")]
    public async Task<IActionResult> ResetPassword(Guid id, [FromBody] ResetStaffPassword command, CancellationToken ct)
    {
        if (id != command.Id) return BadRequest(new { error = "Staff account ID mismatch." });
        await sender.Send(command, ct);
        return NoContent();
    }
}
