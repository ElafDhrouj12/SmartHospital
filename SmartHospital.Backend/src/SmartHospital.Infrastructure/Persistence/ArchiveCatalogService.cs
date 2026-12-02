using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Facilities;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Common;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence;

/// <summary>Archive/restore for administrative master data. Patient archive stays in its specialized workflow.</summary>
public sealed class ArchiveCatalogService(
    HospitalDbContext db,
    UserManager<HospitalUser> users,
    ICurrentUser currentUser) : IArchiveCatalogService
{
    private void Admin()
    {
        if (currentUser.Id is null || !currentUser.IsInRole(StaffRoles.Admin))
            throw new UnauthorizedAccessException("Only an administrator may archive or restore records.");
    }

    private static readonly string[] Supported =
        ["staff", "doctors", "nurses", "departments", "rooms", "beds"];

    private static void Category(string category)
    {
        if (!Supported.Contains(category))
            throw new StaffDirectoryRuleException("Unsupported archive category.");
    }
    private static string Version(byte[] value) => Convert.ToBase64String(value);
    private static void CheckVersion(byte[] value,string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
            throw new StaffDirectoryRuleException("Refresh the record before changing archive status.");
        byte[] supplied;
        try { supplied=Convert.FromBase64String(token); }
        catch (FormatException){throw new StaffDirectoryRuleException("Invalid record version.");}
        if(!value.SequenceEqual(supplied))
            throw new StaffDirectoryConflictException("Record was changed. Refresh and retry.");
    }

    public async Task<IReadOnlyList<ArchiveItemDto>> ListAsync(string category,CancellationToken ct)
    {
        Admin();Category(category);
        var rows=new List<ArchiveItemDto>();
        switch(category)
        {
            case "departments":
                rows.AddRange((await db.Departments.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>x.DeletedAt!=null).OrderBy(x=>x.Name).ToListAsync(ct))
                    .Select(x=>new ArchiveItemDto(x.Id,x.Name,x.Description??"",category,
                        x.DeletedAt,false,Version(x.RowVersion))));
                break;
            case "rooms":
            {
                var deleted=await db.Rooms.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>x.DeletedAt!=null).OrderBy(x=>x.Name).ToListAsync(ct);
                var deptIds=deleted.Select(x=>x.DepartmentId).Distinct().ToArray();
                var departments=await db.Departments.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>deptIds.Contains(x.Id)).ToDictionaryAsync(x=>x.Id,x=>x.Name,ct);
                rows.AddRange(deleted.Select(x=>new ArchiveItemDto(x.Id,x.Name,
                    $"{departments.GetValueOrDefault(x.DepartmentId,"Unknown")} · Capacity: {x.Capacity} · Suite: {(x.IsSuite?"Yes":"No")}",
                    category,x.DeletedAt,false,Version(x.RowVersion))));
                break;
            }
            case "beds":
            {
                var deleted=await db.Beds.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>x.DeletedAt!=null).OrderBy(x=>x.Label).ToListAsync(ct);
                var roomIds=deleted.Select(x=>x.RoomId).Distinct().ToArray();
                var rooms=await db.Rooms.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>roomIds.Contains(x.Id)).ToListAsync(ct);
                var deptIds=rooms.Select(x=>x.DepartmentId).Distinct().ToArray();
                var depts=await db.Departments.IgnoreQueryFilters().AsNoTracking()
                    .Where(x=>deptIds.Contains(x.Id)).ToDictionaryAsync(x=>x.Id,x=>x.Name,ct);
                rows.AddRange(deleted.Select(x=>{
                    var room=rooms.FirstOrDefault(r=>r.Id==x.RoomId);
                    var detail=room is null?"Room missing":$"{depts.GetValueOrDefault(room.DepartmentId,"Unknown")} / {room.Name} · {x.Status}";
                    return new ArchiveItemDto(x.Id,x.Label,detail,category,x.DeletedAt,false,Version(x.RowVersion));
                }));
                break;
            }
            case "doctors":
            {
                var disabled=await db.Doctors.AsNoTracking().Where(x=>!x.IsActive).ToListAsync(ct);
                var ids=disabled.Select(x=>x.UserId).ToArray();
                var names=await db.Users.AsNoTracking().Where(x=>ids.Contains(x.Id))
                    .ToDictionaryAsync(x=>x.Id,x=>x.FullName,ct);
                rows.AddRange(disabled.Select(x=>new ArchiveItemDto(x.Id,
                    names.GetValueOrDefault(x.UserId,"Doctor"),x.Specialty,category,null,true,Version(x.RowVersion))));
                break;
            }
            case "nurses":
            {
                var disabled=await db.Nurses.AsNoTracking().Where(x=>!x.IsActive).ToListAsync(ct);
                var ids=disabled.Select(x=>x.UserId).ToArray();
                var names=await db.Users.AsNoTracking().Where(x=>ids.Contains(x.Id))
                    .ToDictionaryAsync(x=>x.Id,x=>x.FullName,ct);
                rows.AddRange(disabled.Select(x=>new ArchiveItemDto(x.Id,
                    names.GetValueOrDefault(x.UserId,"Nurse"),"Nurse profile",category,null,true,Version(x.RowVersion))));
                break;
            }
            case "staff":
            {
                var disabled=await db.Users.AsNoTracking().Where(x=>!x.IsActive)
                    .OrderBy(x=>x.FullName).ToListAsync(ct);
                rows.AddRange(disabled.Select(x=>new ArchiveItemDto(x.Id,x.FullName,
                    x.Email??"",category,null,true,null)));
                break;
            }
        }
        return rows;
    }

    public async Task ArchiveAsync(string category,Guid id,string? rowVersion,CancellationToken ct)
    {
        Admin();Category(category);
        switch(category)
        {
            case "staff":
            {
                var account=await users.FindByIdAsync(id.ToString())??throw new KeyNotFoundException("Staff account not found.");
                if(!account.IsActive) throw new StaffDirectoryRuleException("Account is already inactive.");
                if(account.Id==currentUser.Id)throw new StaffDirectoryRuleException("Cannot archive your own account.");
                if(await users.IsInRoleAsync(account,StaffRoles.Admin))
                {
                    var role=await db.Roles.FirstAsync(x=>x.Name==StaffRoles.Admin,ct);
                    var count=await (from user in db.Users join link in db.UserRoles
                        on user.Id equals link.UserId
                        where link.RoleId==role.Id && user.IsActive && user.Id!=id
                        select user.Id).CountAsync(ct);
                    if(count==0)throw new StaffDirectoryRuleException("At least one active Admin must remain.");
                }
                await using var transaction=await db.Database.BeginTransactionAsync(ct);
                account.IsActive=false;
                EnsureSuccess(await users.UpdateAsync(account));
                EnsureSuccess(await users.UpdateSecurityStampAsync(account));
                await transaction.CommitAsync(ct);
                return;
            }
            case "doctors":
            {
                var doctor=await db.Doctors.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Doctor not found.");
                CheckVersion(doctor.RowVersion,rowVersion);
                if(!doctor.IsActive)throw new StaffDirectoryRuleException("Doctor is already inactive.");
                doctor.IsActive=false;doctor.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "nurses":
            {
                var nurse=await db.Nurses.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Nurse not found.");
                CheckVersion(nurse.RowVersion,rowVersion);
                if(!nurse.IsActive)throw new StaffDirectoryRuleException("Nurse is already inactive.");
                nurse.IsActive=false;nurse.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "departments":
            {
                var dept=await db.Departments.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Department not found.");
                CheckVersion(dept.RowVersion,rowVersion);
                if(await db.Rooms.AnyAsync(x=>x.DepartmentId==id,ct) ||
                   await db.DoctorDepartments.AnyAsync(x=>x.DepartmentId==id,ct) ||
                   await db.Nurses.AnyAsync(x=>x.DepartmentId==id,ct))
                    throw new StaffDirectoryRuleException("Remove rooms and clinical assignments before archiving the department.");
                dept.DeletedAt=DateTime.UtcNow;dept.UpdatedAt=dept.DeletedAt;
                break;
            }
            case "rooms":
            {
                var room=await db.Rooms.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Room not found.");
                CheckVersion(room.RowVersion,rowVersion);
                if(await db.Beds.AnyAsync(x=>x.RoomId==id,ct))
                    throw new StaffDirectoryRuleException("Archive all room beds first.");
                room.DeletedAt=DateTime.UtcNow;room.UpdatedAt=room.DeletedAt;
                break;
            }
            case "beds":
            {
                var bed=await db.Beds.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Bed not found.");
                CheckVersion(bed.RowVersion,rowVersion);
                if(bed.Status=="Occupied")throw new StaffDirectoryRuleException("Occupied beds cannot be archived.");
                bed.DeletedAt=DateTime.UtcNow;bed.UpdatedAt=bed.DeletedAt;
                var room=await db.Rooms.FirstAsync(x=>x.Id==bed.RoomId,ct);
                room.UpdatedAt=DateTime.UtcNow;
                break;
            }
        }
        await SaveAsync(ct);
    }

    public async Task RestoreAsync(string category,Guid id,string? rowVersion,CancellationToken ct)
    {
        Admin();Category(category);
        switch(category)
        {
            case "staff":
            {
                var account=await users.FindByIdAsync(id.ToString())
                    ??throw new KeyNotFoundException("Staff account not found.");
                if(account.IsActive)throw new StaffDirectoryRuleException("Account is already active.");
                await using var transaction=await db.Database.BeginTransactionAsync(ct);
                account.IsActive=true;
                EnsureSuccess(await users.UpdateAsync(account));
                EnsureSuccess(await users.UpdateSecurityStampAsync(account));
                await transaction.CommitAsync(ct);
                return;
            }
            case "doctors":
            {
                var doctor=await db.Doctors.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Doctor not found.");
                CheckVersion(doctor.RowVersion,rowVersion);
                var user=await db.Users.FirstAsync(x=>x.Id==doctor.UserId,ct);
                if(!user.IsActive) throw new StaffDirectoryRuleException("Reactivate the linked staff account first.");
                if(!await users.IsInRoleAsync(user,StaffRoles.Doctor))
                    throw new StaffDirectoryRuleException("Linked account must have Doctor role.");
                doctor.IsActive=true;doctor.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "nurses":
            {
                var nurse=await db.Nurses.FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Nurse not found.");
                CheckVersion(nurse.RowVersion,rowVersion);
                var user=await db.Users.FirstAsync(x=>x.Id==nurse.UserId,ct);
                if(!user.IsActive)throw new StaffDirectoryRuleException("Reactivate the linked staff account first.");
                if(!await users.IsInRoleAsync(user,StaffRoles.Nurse))
                    throw new StaffDirectoryRuleException("Linked account must have Nurse role.");
                nurse.IsActive=true;nurse.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "departments":
            {
                var dept=await db.Departments.IgnoreQueryFilters().FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Archived department not found.");
                if(dept.DeletedAt==null)throw new StaffDirectoryRuleException("Department is not archived.");
                CheckVersion(dept.RowVersion,rowVersion);
                if(await db.Departments.AnyAsync(x=>x.Name==dept.Name,ct))
                    throw new StaffDirectoryConflictException("An active department with this name already exists.");
                dept.DeletedAt=null;dept.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "rooms":
            {
                var room=await db.Rooms.IgnoreQueryFilters().FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Archived room not found.");
                if(room.DeletedAt==null)throw new StaffDirectoryRuleException("Room is not archived.");
                CheckVersion(room.RowVersion,rowVersion);
                var dept=await db.Departments.FirstOrDefaultAsync(x=>x.Id==room.DepartmentId,ct);
                if(dept==null||!dept.IsActive)
                    throw new StaffDirectoryRuleException("Restore and activate the department before restoring this room.");
                if(await db.Rooms.AnyAsync(x=>x.DepartmentId==dept.Id && x.Name==room.Name,ct))
                    throw new StaffDirectoryConflictException("A room with this name already exists.");
                room.DeletedAt=null;room.UpdatedAt=DateTime.UtcNow;
                break;
            }
            case "beds":
            {
                var bed=await db.Beds.IgnoreQueryFilters().FirstOrDefaultAsync(x=>x.Id==id,ct)
                    ??throw new KeyNotFoundException("Archived bed not found.");
                if(bed.DeletedAt==null)throw new StaffDirectoryRuleException("Bed is not archived.");
                CheckVersion(bed.RowVersion,rowVersion);
                var room=await db.Rooms.FirstOrDefaultAsync(x=>x.Id==bed.RoomId,ct);
                if(room==null||!room.IsActive)
                    throw new StaffDirectoryRuleException("Restore the room before the bed.");
                var dept=await db.Departments.FirstOrDefaultAsync(x=>x.Id==room.DepartmentId,ct);
                if(dept==null||!dept.IsActive)
                    throw new StaffDirectoryRuleException("Restore and activate the department first.");
                if(await db.Beds.CountAsync(x=>x.RoomId==room.Id,ct)>=room.Capacity)
                    throw new StaffDirectoryRuleException("Room is full; increase capacity before restoring the bed.");
                if(await db.Beds.AnyAsync(x=>x.RoomId==room.Id&&x.Label==bed.Label,ct))
                    throw new StaffDirectoryConflictException("Bed label already exists in this room.");
                bed.DeletedAt=null;bed.UpdatedAt=DateTime.UtcNow;
                room.UpdatedAt=DateTime.UtcNow;
                break;
            }
        }
        await SaveAsync(ct);
    }

    private static void EnsureSuccess(IdentityResult result)
    {
        if(!result.Succeeded)
            throw new StaffDirectoryRuleException(string.Join("; ",result.Errors.Select(e=>e.Description)));
    }
    private async Task SaveAsync(CancellationToken ct)
    {
        try{await db.SaveChangesAsync(ct);}
        catch(DbUpdateConcurrencyException)
        {throw new StaffDirectoryConflictException("Record changed concurrently. Refresh and try again.");}
        catch(DbUpdateException e)
        {throw new StaffDirectoryConflictException("Cannot change this archived record because of a database constraint: "+e.InnerException?.GetType().Name);}
    }
}
