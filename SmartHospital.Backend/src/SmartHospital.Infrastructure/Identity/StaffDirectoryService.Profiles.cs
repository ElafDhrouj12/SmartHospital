using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Identity;

public sealed partial class StaffDirectoryService
{
    private async Task SaveDirectoryAsync(CancellationToken ct)
    {
        try { await _db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        {
            throw new StaffDirectoryConflictException("This record changed. Refresh and try again.");
        }
        catch (DbUpdateException error) when (error.InnerException is SqlException { Number: 2601 or 2627 })
        {
            throw new StaffDirectoryConflictException("A matching record or assignment already exists.");
        }
    }

    private static void CheckVersion(byte[] current, string supplied)
    {
        byte[] expected;
        try { expected = Convert.FromBase64String(supplied); }
        catch (FormatException) { throw new StaffDirectoryRuleException("Invalid row version."); }
        if (!current.SequenceEqual(expected))
            throw new StaffDirectoryConflictException("This record changed. Refresh and try again.");
    }

    private static DepartmentDto DepartmentDtoOf(Department x)
        => new(x.Id, x.Name, x.Description, x.IsActive, Convert.ToBase64String(x.RowVersion));

    public async Task<IReadOnlyList<DepartmentDto>> GetDepartmentsAsync(CancellationToken ct)
        => (await _db.Departments.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct))
            .Select(DepartmentDtoOf).ToList();

    private async Task<Department> RequireDepartmentAsync(Guid id, CancellationToken ct)
        => await _db.Departments.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new KeyNotFoundException("Department not found.");

    private async Task<Department> RequireActiveDepartmentAsync(Guid id, CancellationToken ct)
    {
        var dept = await RequireDepartmentAsync(id, ct);
        if (!dept.IsActive) throw new StaffDirectoryRuleException("Inactive departments cannot receive new assignments.");
        return dept;
    }

    public async Task<DepartmentDto> CreateDepartmentAsync(CreateDepartment request, CancellationToken ct)
    {
        RequireAdmin();
        var name = Normalize(request.Name);
        if (await _db.Departments.AnyAsync(x => x.Name == name, ct))
            throw new StaffDirectoryConflictException("Department name already exists.");
        var dept = new Department { Name = name, Description = request.Description?.Trim(), IsActive = true };
        _db.Departments.Add(dept);
        await SaveDirectoryAsync(ct);
        return DepartmentDtoOf(dept);
    }

    public async Task<DepartmentDto> UpdateDepartmentAsync(UpdateDepartment request, CancellationToken ct)
    {
        RequireAdmin();
        var dept = await RequireDepartmentAsync(request.Id, ct);
        CheckVersion(dept.RowVersion, request.RowVersion);
        var name = Normalize(request.Name);
        if (await _db.Departments.AnyAsync(x => x.Id != dept.Id && x.Name == name, ct))
            throw new StaffDirectoryConflictException("Department name already exists.");
        dept.Name = name;
        dept.Description = request.Description?.Trim();
        dept.IsActive = request.IsActive;
        dept.UpdatedAt = DateTime.UtcNow;
        await SaveDirectoryAsync(ct);
        return DepartmentDtoOf(dept);
    }

    private async Task<Doctor> RequireDoctorAsync(Guid id, CancellationToken ct)
        => await _db.Doctors.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new KeyNotFoundException("Doctor profile not found.");

    private async Task<Nurse> RequireNurseAsync(Guid id, CancellationToken ct)
        => await _db.Nurses.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new KeyNotFoundException("Nurse profile not found.");

    private async Task EnsureAccountRoleAsync(Guid id, string role, CancellationToken ct)
    {
        var user = await RequireUserAsync(id);
        if (!user.IsActive) throw new StaffDirectoryRuleException("This account must be active to create a clinical profile.");
        if (!await _users.IsInRoleAsync(user, role))
            throw new StaffDirectoryRuleException("Staff account does not have the required clinical role.");
    }

    private async Task<DoctorDto> ToDoctorAsync(Doctor doctor, CancellationToken ct)
    {
        var user = await RequireUserAsync(doctor.UserId);
        var members = await (from link in _db.DoctorSchedules.AsNoTracking()
                             join dept in _db.Departments.AsNoTracking() on link.DepartmentId equals dept.Id
                             where link.DoctorId == doctor.Id && link.IsActive && dept.IsActive
                             orderby dept.Name
                             select new { dept.Id, dept.Name }).Distinct().OrderBy(x=>x.Name).ToListAsync(ct);
        return new DoctorDto(doctor.Id, doctor.UserId, user.FullName, user.Email ?? "",
            doctor.Specialty, doctor.IsActive, Convert.ToBase64String(doctor.RowVersion), members.Select(x=>new DepartmentMembershipDto(x.Id,x.Name)).ToArray());
    }

    public async Task<IReadOnlyList<DoctorDto>> GetDoctorsAsync(CancellationToken ct)
    {
        var doctors = await _db.Doctors.AsNoTracking().OrderBy(x => x.CreatedAt).ToListAsync(ct);
        var result = new List<DoctorDto>(doctors.Count);
        foreach (var doctor in doctors) result.Add(await ToDoctorAsync(doctor, ct));
        return result.OrderBy(x => x.FullName).ToList();
    }

    public async Task<DoctorDto> CreateDoctorAsync(CreateDoctorProfile request, CancellationToken ct)
    {
        await Task.CompletedTask; throw new StaffDirectoryRuleException("Create doctors from Staff.");
    }

    public async Task<DoctorDto> UpdateDoctorAsync(UpdateDoctorProfile request, CancellationToken ct)
    {
        RequireAdmin();
        var doctor = await RequireDoctorAsync(request.Id, ct);
        CheckVersion(doctor.RowVersion, request.RowVersion);
        if (request.IsActive && !doctor.IsActive)
            await EnsureAccountRoleAsync(doctor.UserId, StaffRoles.Doctor, ct);
        doctor.Specialty = request.Specialty.Trim();
        doctor.IsActive = request.IsActive;
        doctor.UpdatedAt = DateTime.UtcNow;
        await SaveDirectoryAsync(ct);
        return await ToDoctorAsync(doctor, ct);
    }

    public async Task<DoctorDto> AssignDepartmentAsync(AssignDoctorDepartment request, CancellationToken ct)
    {
        await Task.CompletedTask; throw new StaffDirectoryRuleException("Assign departments in Scheduling.");
    }

    public async Task<DoctorDto> RemoveDepartmentAsync(RemoveDoctorDepartment request, CancellationToken ct)
    {
        await Task.CompletedTask; throw new StaffDirectoryRuleException("Remove department assignments in Scheduling.");
    }
    private async Task<NurseDto> ToNurseAsync(Nurse nurse, CancellationToken ct)
    {
        var user = await RequireUserAsync(nurse.UserId);
        var departments = await (from shift in _db.NurseShifts.AsNoTracking()
            join dept in _db.Departments.AsNoTracking() on shift.DepartmentId equals dept.Id
            where shift.NurseId == nurse.Id && dept.IsActive
            select new { dept.Id, dept.Name }).Distinct().OrderBy(x=>x.Name).ToListAsync(ct);
        Guid? departmentId = departments.Count == 1 ? departments[0].Id : null;
        var name = departments.Count == 0 ? null : string.Join(", ", departments.Select(x=>x.Name));
        return new NurseDto(nurse.Id, nurse.UserId, user.FullName, user.Email ?? "",
            departmentId, name, nurse.IsActive, Convert.ToBase64String(nurse.RowVersion));
    }

    public async Task<IReadOnlyList<NurseDto>> GetNursesAsync(CancellationToken ct)
    {
        var nurses = await _db.Nurses.AsNoTracking().OrderBy(x => x.CreatedAt).ToListAsync(ct);
        var result = new List<NurseDto>(nurses.Count);
        foreach (var nurse in nurses) result.Add(await ToNurseAsync(nurse, ct));
        return result.OrderBy(x => x.FullName).ToList();
    }

    public async Task<NurseDto> CreateNurseAsync(CreateNurseProfile request, CancellationToken ct)
    {
        await Task.CompletedTask; throw new StaffDirectoryRuleException("Create nurses from Staff.");
    }

    public async Task<NurseDto> UpdateNurseAsync(UpdateNurseProfile request, CancellationToken ct)
    {
        RequireAdmin();
        var nurse = await RequireNurseAsync(request.Id, ct);
        CheckVersion(nurse.RowVersion, request.RowVersion);
        if (request.IsActive && !nurse.IsActive)
            await EnsureAccountRoleAsync(nurse.UserId, StaffRoles.Nurse, ct);
        if (request.DepartmentId != nurse.DepartmentId) throw new StaffDirectoryRuleException("Assign departments in Scheduling.");
        nurse.IsActive = request.IsActive;
        nurse.UpdatedAt = DateTime.UtcNow;
        await SaveDirectoryAsync(ct);
        return await ToNurseAsync(nurse, ct);
    }
}
