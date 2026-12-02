using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Staff;

namespace SmartHospital.Infrastructure.Identity;

public sealed partial class StaffDirectoryService
{
    public async Task DeleteDepartmentAsync(DeleteDepartment request,CancellationToken ct)
    {
        RequireAdmin();
        var dept=await RequireDepartmentAsync(request.Id,ct);
        CheckVersion(dept.RowVersion,request.RowVersion);
        if(await _db.Rooms.AnyAsync(x=>x.DepartmentId==dept.Id,ct))
            throw new StaffDirectoryRuleException("Remove the department's rooms and beds first.");
        if(await _db.DoctorDepartments.AnyAsync(x=>x.DepartmentId==dept.Id,ct))
            throw new StaffDirectoryRuleException("Remove doctor assignments before deleting the department.");
        if(await _db.Nurses.AnyAsync(x=>x.DepartmentId==dept.Id,ct))
            throw new StaffDirectoryRuleException("Reassign nurses before deleting the department.");
        dept.DeletedAt=DateTime.UtcNow;
        dept.UpdatedAt=dept.DeletedAt;
        await SaveDirectoryAsync(ct);
    }
}
