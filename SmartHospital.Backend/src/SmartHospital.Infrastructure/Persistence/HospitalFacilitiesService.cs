using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Facilities;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class HospitalFacilitiesService(HospitalDbContext db, ICurrentUser user)
    : IFacilityDirectoryService, IDoctorActivityService
{
    private void RequireAdmin()
    {
        if (user.Id is null || !user.IsInRole(StaffRoles.Admin))
            throw new UnauthorizedAccessException("Only administrators manage rooms and beds.");
    }

    private void RequireClinicalAccess(Guid doctorId)
    {
        if (user.Id is not Guid accountId)
            throw new UnauthorizedAccessException("Sign in to access clinical history.");
        if (user.IsInRole(StaffRoles.Admin)) return;
        if (!user.IsInRole(StaffRoles.Doctor) || !db.Doctors.Any(d =>
                d.Id == doctorId && d.UserId == accountId && d.IsActive))
            throw new UnauthorizedAccessException("Only Admin or the linked doctor can access this activity history.");
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        { throw new StaffDirectoryConflictException("The record changed. Refresh and try again."); }
        catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2601 or 2627 or 547 })
        { throw new StaffDirectoryConflictException("This change conflicts with an existing hospital record."); }
    }

    private static void Version(byte[] actual, string token)
    {
        byte[] expected;
        try {expected=Convert.FromBase64String(token);}
        catch(FormatException){throw new StaffDirectoryRuleException("Invalid concurrency token.");}
        if(!actual.SequenceEqual(expected))
            throw new StaffDirectoryConflictException("The record has changed. Refresh and try again.");
    }
    private static string ToVersion(byte[] token) => Convert.ToBase64String(token);

    private async Task<Room> RequireRoomAsync(Guid id,CancellationToken ct)
        => await db.Rooms.FirstOrDefaultAsync(x=>x.Id==id,ct)
           ?? throw new KeyNotFoundException("Room not found.");
    private async Task<Bed> RequireBedAsync(Guid id,CancellationToken ct)
        => await db.Beds.FirstOrDefaultAsync(x=>x.Id==id,ct)
           ?? throw new KeyNotFoundException("Bed not found.");
    private async Task<RoomDto> RoomOfAsync(Room x,CancellationToken ct)
    {
        var dept=await db.Departments.AsNoTracking().FirstAsync(d=>d.Id==x.DepartmentId,ct);
        var count=await db.Beds.CountAsync(b=>b.RoomId==x.Id,ct);
        return new(x.Id,x.DepartmentId,dept.Name,x.Name,x.Capacity,count,x.IsActive,x.IsSuite,ToVersion(x.RowVersion));
    }
    private async Task<BedDto> BedOfAsync(Bed x,CancellationToken ct)
    {
        var room=await db.Rooms.AsNoTracking().FirstAsync(r=>r.Id==x.RoomId,ct);
        var dept=await db.Departments.AsNoTracking().FirstAsync(d=>d.Id==room.DepartmentId,ct);
        return new(x.Id,x.RoomId,room.Name,dept.Id,dept.Name,x.Label,x.Status,ToVersion(x.RowVersion));
    }
    public async Task<IReadOnlyList<RoomDto>> RoomsAsync(CancellationToken ct)
    {
        var rooms=await db.Rooms.AsNoTracking().OrderBy(x=>x.Name).ToListAsync(ct);
        var result=new List<RoomDto>();
        foreach(var room in rooms) result.Add(await RoomOfAsync(room,ct));
        return result.OrderBy(x=>x.DepartmentName).ThenBy(x=>x.Name).ToList();
    }
    public async Task<RoomDto> CreateRoomAsync(CreateRoom request,CancellationToken ct)
    {
        RequireAdmin();
        var dept=await db.Departments.FirstOrDefaultAsync(x=>x.Id==request.DepartmentId,ct)
            ?? throw new KeyNotFoundException("Department not found.");
        if(!dept.IsActive) throw new StaffDirectoryRuleException("Cannot create rooms in an inactive department.");
        var name=request.Name.Trim();
        if(await db.Rooms.AnyAsync(x=>x.DepartmentId==dept.Id&&x.Name==name,ct))
            throw new StaffDirectoryConflictException("Room name already exists within this department.");
        var room=new Room{DepartmentId=dept.Id,Name=name,Capacity=request.Capacity,IsSuite=request.IsSuite};
        db.Rooms.Add(room); await SaveAsync(ct); return await RoomOfAsync(room,ct);
    }
    public async Task<RoomDto> UpdateRoomAsync(UpdateRoom request,CancellationToken ct)
    {
        RequireAdmin();
        var room=await RequireRoomAsync(request.Id,ct);
        Version(room.RowVersion,request.RowVersion);
        if(request.Capacity<await db.Beds.CountAsync(x=>x.RoomId==room.Id,ct))
            throw new StaffDirectoryRuleException("Room capacity cannot be below the number of existing beds.");
        if(await db.Rooms.AnyAsync(x=>x.Id!=room.Id&&x.DepartmentId==room.DepartmentId
            &&x.Name==request.Name.Trim(),ct))
            throw new StaffDirectoryConflictException("Room name already exists within this department.");
        room.Name=request.Name.Trim();room.Capacity=request.Capacity;
        room.IsActive=request.IsActive;room.IsSuite=request.IsSuite;room.UpdatedAt=DateTime.UtcNow;
        await SaveAsync(ct);return await RoomOfAsync(room,ct);
    }
    public async Task DeleteRoomAsync(DeleteRoom request,CancellationToken ct)
    {
        RequireAdmin();
        var room=await RequireRoomAsync(request.Id,ct);
        Version(room.RowVersion,request.RowVersion);
        if(await db.Beds.AnyAsync(x=>x.RoomId==room.Id,ct))
            throw new StaffDirectoryRuleException("Delete or relocate the room's beds before archiving the room.");
        room.DeletedAt=DateTime.UtcNow;room.UpdatedAt=room.DeletedAt;
        await SaveAsync(ct);
    }
    public async Task<IReadOnlyList<BedDto>> BedsAsync(CancellationToken ct)
    {
        var beds=await db.Beds.AsNoTracking().OrderBy(x=>x.Label).ToListAsync(ct);
        var result=new List<BedDto>();
        foreach(var bed in beds) result.Add(await BedOfAsync(bed,ct));
        return result.OrderBy(x=>x.DepartmentName).ThenBy(x=>x.RoomName).ThenBy(x=>x.Label).ToList();
    }
    public async Task<BedDto> CreateBedAsync(CreateBed request,CancellationToken ct)
    {
        RequireAdmin();
        var room=await RequireRoomAsync(request.RoomId,ct);
        var dept=await db.Departments.FirstAsync(x=>x.Id==room.DepartmentId,ct);
        if(!room.IsActive||!dept.IsActive)
            throw new StaffDirectoryRuleException("Cannot add beds to an inactive room or department.");
        if(await db.Beds.CountAsync(x=>x.RoomId==room.Id,ct)>=room.Capacity)
            throw new StaffDirectoryRuleException("Room capacity has been reached.");
        if(await db.Beds.AnyAsync(x=>x.RoomId==room.Id&&x.Label==request.Label.Trim(),ct))
            throw new StaffDirectoryConflictException("Bed label already exists in this room.");
        var bed=new Bed{RoomId=room.Id,Label=request.Label.Trim(),Status=request.Status};
        db.Beds.Add(bed);
        room.UpdatedAt=DateTime.UtcNow; // RowVersion serializes capacity checks against concurrent bed creations.
        await SaveAsync(ct);return await BedOfAsync(bed,ct);
    }
    public async Task<BedDto> UpdateBedAsync(UpdateBed request,CancellationToken ct)
    {
        RequireAdmin();
        var bed=await RequireBedAsync(request.Id,ct);
        Version(bed.RowVersion,request.RowVersion);
        if(bed.Status=="Occupied")
            throw new StaffDirectoryRuleException("An occupied bed must be released through the admission/discharge workflow.");
        if(await db.Beds.AnyAsync(x=>x.Id!=bed.Id&&x.RoomId==bed.RoomId&&x.Label==request.Label.Trim(),ct))
            throw new StaffDirectoryConflictException("Bed label already exists in this room.");
        bed.Label=request.Label.Trim();bed.Status=request.Status;bed.UpdatedAt=DateTime.UtcNow;
        await SaveAsync(ct);return await BedOfAsync(bed,ct);
    }
    public async Task DeleteBedAsync(DeleteBed request,CancellationToken ct)
    {
        RequireAdmin();
        var bed=await RequireBedAsync(request.Id,ct);
        Version(bed.RowVersion,request.RowVersion);
        if(bed.Status=="Occupied")
            throw new StaffDirectoryRuleException("Occupied beds cannot be deleted.");
        bed.DeletedAt=DateTime.UtcNow;bed.UpdatedAt=bed.DeletedAt;
        var room=await RequireRoomAsync(bed.RoomId,ct);
        room.UpdatedAt=DateTime.UtcNow;
        await SaveAsync(ct);
    }

    public async Task<IReadOnlyList<DoctorActivityDto>> ListAsync(Guid doctorId,CancellationToken ct)
    {
        if(!await db.Doctors.AnyAsync(x=>x.Id==doctorId,ct))
            throw new KeyNotFoundException("Doctor profile not found.");
        RequireClinicalAccess(doctorId);
        var activity=await db.Set<DoctorActivity>().AsNoTracking()
            .Where(x=>x.DoctorId==doctorId).OrderByDescending(x=>x.PerformedAt).ToListAsync(ct);
        var patientIds=activity.Select(a=>a.PatientId).Distinct().ToArray();
        var patients=await db.Patients.IgnoreQueryFilters().AsNoTracking()
            .Where(x=>patientIds.Contains(x.Id))
            .ToDictionaryAsync(x=>x.Id,x=>x.FullName,ct);
        return activity.Select(x=>new DoctorActivityDto(x.Id,x.DoctorId,x.PatientId,
            patients.GetValueOrDefault(x.PatientId,"Archived patient"),x.ActivityType,x.Title,
            x.Notes,x.PerformedAt,x.CreatedAt,x.RecordedByUserId)).ToList();
    }
    public async Task<DoctorActivityDto> CreateAsync(CreateDoctorActivity request,CancellationToken ct)
    {
        RequireClinicalAccess(request.DoctorId);
        var doctor=await db.Doctors.FirstOrDefaultAsync(x=>x.Id==request.DoctorId,ct)
            ?? throw new KeyNotFoundException("Doctor profile not found.");
        if(!doctor.IsActive)
            throw new StaffDirectoryRuleException("Cannot record new activity for an inactive doctor.");
        var patient=await db.Patients.FirstOrDefaultAsync(x=>x.Id==request.PatientId,ct)
            ?? throw new KeyNotFoundException("Active patient not found.");
        if(request.PerformedAt> DateTime.UtcNow.AddMinutes(5))
            throw new StaffDirectoryRuleException("Cannot record future activity.");
        var entity=new DoctorActivity {
            DoctorId=doctor.Id, PatientId=patient.Id,ActivityType=request.ActivityType,
            Title=request.Title.Trim(),Notes=request.Notes?.Trim(),
            PerformedAt=DateTime.SpecifyKind(request.PerformedAt,DateTimeKind.Utc),
            RecordedByUserId=user.Id!.Value
        };
        db.Set<DoctorActivity>().Add(entity); await SaveAsync(ct);
        return new(entity.Id,entity.DoctorId,entity.PatientId,patient.FullName,entity.ActivityType,
            entity.Title,entity.Notes,entity.PerformedAt,entity.CreatedAt,entity.RecordedByUserId);
    }
}
