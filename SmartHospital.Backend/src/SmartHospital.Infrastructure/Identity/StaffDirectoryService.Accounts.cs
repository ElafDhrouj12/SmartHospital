using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Application.Staff;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Persistence;

namespace SmartHospital.Infrastructure.Identity;

public sealed partial class StaffDirectoryService : IStaffDirectoryService
{
    private readonly HospitalDbContext _db;
    private readonly UserManager<HospitalUser> _users;
    private readonly ICurrentUser _currentUser;

    public StaffDirectoryService(HospitalDbContext db, UserManager<HospitalUser> users, ICurrentUser currentUser)
    {
        _db = db;
        _users = users;
        _currentUser = currentUser;
    }

    private void RequireAdmin()
    {
        if (!_currentUser.IsInRole(StaffRoles.Admin) || _currentUser.Id is null)
            throw new UnauthorizedAccessException("Only administrators may manage hospital staff and departments.");
    }

    private static void EnsureSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new StaffDirectoryRuleException(string.Join("; ", result.Errors.Select(x => x.Description)));
    }

    private async Task<HospitalUser> RequireUserAsync(Guid id)
        => await _users.FindByIdAsync(id.ToString()) ?? throw new KeyNotFoundException("Staff account not found.");

    private async Task<string> GetRoleAsync(HospitalUser user)
        => (await _users.GetRolesAsync(user)).FirstOrDefault()
            ?? throw new StaffDirectoryRuleException("Staff account has no assigned role.");

    private async Task<StaffAccountDto> ToAccountAsync(HospitalUser user)
        => new(user.Id, user.FullName, user.Email ?? "", await GetRoleAsync(user), user.IsActive);

    private static string Normalize(string value) => value.Trim();

    public async Task<IReadOnlyList<StaffAccountDto>> GetAccountsAsync(string? search, CancellationToken ct)
    {
        RequireAdmin();
        var query = _db.Users.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var value = search.Trim();
            query = query.Where(x => x.FullName.Contains(value) || (x.Email != null && x.Email.Contains(value)));
        }
        var users = await query.OrderBy(x => x.FullName).ToListAsync(ct);
        var results = new List<StaffAccountDto>(users.Count);
        foreach (var user in users) results.Add(await ToAccountAsync(user));
        return results;
    }

    public async Task<StaffAccountDto> CreateAccountAsync(CreateStaffAccount request, CancellationToken ct)
    {
        RequireAdmin();
        if (!AllowedRoles.Contains(request.Role))
            throw new StaffDirectoryRuleException("Unsupported staff role.");
        if (await _users.FindByEmailAsync(request.Email.Trim()) is not null)
            throw new StaffDirectoryConflictException("A staff account with this email already exists.");

        var user = new HospitalUser
        {
            Id = Guid.NewGuid(),
            FullName = Normalize(request.FullName),
            UserName = request.Email.Trim(),
            Email = request.Email.Trim(),
            EmailConfirmed = true,
            IsActive = true
        };
        EnsureSuccess(await _users.CreateAsync(user, request.Password));
        EnsureSuccess(await _users.AddToRoleAsync(user, request.Role));
        await CreateClinicalProfileAsync(user.Id, request.Role, request.Specialty, ct);
        return await ToAccountAsync(user);
    }

    public async Task<StaffAccountDto> UpdateAccountAsync(UpdateStaffAccount request, CancellationToken ct)
    {
        RequireAdmin();
        var user = await RequireUserAsync(request.Id);
        if (!request.IsActive && user.IsActive)
        {
            if (user.Id == _currentUser.Id)
                throw new StaffDirectoryRuleException("An administrator cannot deactivate their own account.");
            if (await _users.IsInRoleAsync(user, StaffRoles.Admin))
                await EnsureAnotherActiveAdminAsync(user.Id, ct);
        }
        if(request.Specialty is not null)
        {
            if(string.IsNullOrWhiteSpace(request.Specialty)||request.Specialty.Length>140)
                throw new StaffDirectoryRuleException("Medical specialty is required (max 140 characters).");
            var doctor=await _db.Doctors.SingleOrDefaultAsync(x=>x.UserId==user.Id,ct)
                ??throw new StaffDirectoryRuleException("Doctor profile not found.");
            doctor.Specialty=request.Specialty.Trim();doctor.UpdatedAt=DateTime.UtcNow;
        }
        user.FullName = Normalize(request.FullName);
        user.IsActive = request.IsActive;
        EnsureSuccess(await _users.UpdateAsync(user));
        if (!request.IsActive) EnsureSuccess(await _users.UpdateSecurityStampAsync(user));
        return await ToAccountAsync(user);
    }

    private async Task CreateClinicalProfileAsync(Guid id, string role, string? specialty, CancellationToken ct)
    {
        if(role == StaffRoles.Doctor)
        {
            if(string.IsNullOrWhiteSpace(specialty) || specialty.Length > 140)
                throw new StaffDirectoryRuleException("Medical specialty is required for doctors (max 140 characters).");
            _db.Doctors.Add(new Doctor { UserId=id, Specialty=specialty.Trim() });
        }
        else if(role == StaffRoles.Nurse)
            _db.Nurses.Add(new Nurse { UserId=id });
        await SaveDirectoryAsync(ct);
    }

    private static readonly HashSet<string> AllowedRoles = [StaffRoles.Admin, StaffRoles.Receptionist,
        StaffRoles.Doctor, StaffRoles.Nurse];

    private async Task EnsureAnotherActiveAdminAsync(Guid exceptId, CancellationToken ct)
    {
        var adminRole = await _db.Roles.AsNoTracking().FirstOrDefaultAsync(x => x.Name == StaffRoles.Admin, ct);
        if (adminRole is null) throw new StaffDirectoryRuleException("Admin role not found.");
        var count = await (from user in _db.Users
                           join link in _db.UserRoles on user.Id equals link.UserId
                           where link.RoleId == adminRole.Id && user.IsActive && user.Id != exceptId
                           select user.Id).CountAsync(ct);
        if (count == 0)
            throw new StaffDirectoryRuleException("At least one active administrator must remain.");
    }

    public async Task<StaffAccountDto> ChangeRoleAsync(ChangeStaffRole request, CancellationToken ct)
    {
        RequireAdmin();
        if (!AllowedRoles.Contains(request.Role)) throw new StaffDirectoryRuleException("Unsupported staff role.");
        var user = await RequireUserAsync(request.Id);
        var oldRole = await GetRoleAsync(user);
        if (oldRole == request.Role) return await ToAccountAsync(user);
        if (user.Id == _currentUser.Id)
            throw new StaffDirectoryRuleException("An administrator cannot change their own role.");
        if (oldRole == StaffRoles.Admin) await EnsureAnotherActiveAdminAsync(user.Id, ct);

        var hasDoctorProfile = await _db.Doctors.AnyAsync(x => x.UserId == user.Id, ct);
        var hasNurseProfile = await _db.Nurses.AnyAsync(x => x.UserId == user.Id, ct);
        if (hasDoctorProfile || hasNurseProfile)
            throw new StaffDirectoryRuleException("Unlink or retire the clinical profile before changing this account's role.");

        if(await _db.EmployeeShifts.AnyAsync(x=>x.UserId==user.Id,ct))
            throw new StaffDirectoryRuleException("Remove the existing weekly shifts before changing the role.");
        EnsureSuccess(await _users.RemoveFromRoleAsync(user, oldRole));
        EnsureSuccess(await _users.AddToRoleAsync(user, request.Role));
        await CreateClinicalProfileAsync(user.Id, request.Role, request.Specialty, ct);
        EnsureSuccess(await _users.UpdateSecurityStampAsync(user));
        return await ToAccountAsync(user);
    }

    public async Task ResetPasswordAsync(ResetStaffPassword request, CancellationToken ct)
    {
        RequireAdmin();
        var user = await RequireUserAsync(request.Id);
        if (await _users.HasPasswordAsync(user))
            EnsureSuccess(await _users.RemovePasswordAsync(user));
        EnsureSuccess(await _users.AddPasswordAsync(user, request.NewPassword));
        EnsureSuccess(await _users.UpdateSecurityStampAsync(user));
    }
}
