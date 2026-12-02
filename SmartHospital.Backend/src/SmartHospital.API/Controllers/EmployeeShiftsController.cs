using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
namespace SmartHospital.API.Controllers;
[ApiController,Authorize,Route("api/employee-shifts")]
public sealed class EmployeeShiftsController(IEmployeeShiftService service):ControllerBase
{
 [HttpGet("mine")] public Task<IReadOnlyList<EmployeeShiftDto>> Mine(CancellationToken ct)=>service.List(null,ct);
 [HttpGet("{userId:guid}"),Authorize(Roles=StaffRoles.Admin)]
 public Task<IReadOnlyList<EmployeeShiftDto>> List(Guid userId,CancellationToken ct)=>service.List(userId,ct);
 [HttpPost("{userId:guid}"),Authorize(Roles=StaffRoles.Admin)]
 public Task<EmployeeShiftDto> Add(Guid userId,EmployeeShiftInput input,CancellationToken ct)=>service.Add(userId,input,ct);
 [HttpPut("{userId:guid}/{id:guid}"),Authorize(Roles=StaffRoles.Admin)]
 public Task<EmployeeShiftDto> Update(Guid userId,Guid id,EmployeeShiftChange input,CancellationToken ct)=>service.Update(userId,id,input,ct);
 [HttpPut("{userId:guid}/week"),Authorize(Roles=StaffRoles.Admin)]
 public Task<IReadOnlyList<EmployeeShiftDto>> SaveWeek(Guid userId,WeeklyShiftInput input,CancellationToken ct)=>service.SaveWeek(userId,input,ct);
 [HttpDelete("{userId:guid}/{id:guid}"),Authorize(Roles=StaffRoles.Admin)]
 public async Task<IActionResult> Remove(Guid userId,Guid id,[FromQuery]string rowVersion,CancellationToken ct)
 {await service.Remove(userId,id,rowVersion,ct);return NoContent();}
}