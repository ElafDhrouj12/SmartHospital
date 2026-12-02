using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Facilities;
using SmartHospital.Application.Security;

namespace SmartHospital.API.Controllers;

[ApiController]
[Authorize(Roles=StaffRoles.Admin)]
[Route("api/rooms")]
public sealed class RoomsController(ISender sender):ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<RoomDto>> List(CancellationToken ct)
        => sender.Send(new GetRooms(),ct);
    [HttpPost]
    public Task<RoomDto> Create([FromBody] CreateRoom cmd,CancellationToken ct)
        => sender.Send(cmd,ct);
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id,[FromBody] UpdateRoom cmd,CancellationToken ct)
        => id!=cmd.Id?BadRequest(new{error="Room ID mismatch"}):Ok(await sender.Send(cmd,ct));
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id,[FromQuery] string rowVersion,CancellationToken ct)
    {
        await sender.Send(new DeleteRoom(id,rowVersion),ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Roles=StaffRoles.Admin)]
[Route("api/beds")]
public sealed class BedsController(ISender sender):ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<BedDto>> List(CancellationToken ct)
        => sender.Send(new GetBeds(),ct);
    [HttpPost]
    public Task<BedDto> Create([FromBody] CreateBed cmd,CancellationToken ct)
        => sender.Send(cmd,ct);
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id,[FromBody] UpdateBed cmd,CancellationToken ct)
        => id!=cmd.Id?BadRequest(new{error="Bed ID mismatch"}):Ok(await sender.Send(cmd,ct));
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id,[FromQuery] string rowVersion,CancellationToken ct)
    {
        await sender.Send(new DeleteBed(id,rowVersion),ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Roles=StaffRoles.Admin+","+StaffRoles.Doctor)]
[Route("api/doctors/{doctorId:guid}/activities")]
public sealed class DoctorActivitiesController(ISender sender):ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<DoctorActivityDto>> List(Guid doctorId,CancellationToken ct)
        => sender.Send(new GetDoctorActivities(doctorId),ct);

    [HttpPost]
    public async Task<IActionResult> Create(Guid doctorId,[FromBody] CreateDoctorActivity cmd,CancellationToken ct)
        => doctorId!=cmd.DoctorId?BadRequest(new{error="Doctor ID mismatch"})
            :Ok(await sender.Send(cmd,ct));
}
