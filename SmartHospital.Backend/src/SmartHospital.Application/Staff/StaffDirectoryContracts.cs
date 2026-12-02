using MediatR;

namespace SmartHospital.Application.Staff;

public sealed record StaffAccountDto(Guid Id, string FullName, string Email, string Role, bool IsActive);
public sealed record DepartmentDto(Guid Id, string Name, string? Description, bool IsActive, string RowVersion);
public sealed record DepartmentMembershipDto(Guid DepartmentId, string Name);
public sealed record DoctorDto(Guid Id, Guid UserId, string FullName, string Email, string Specialty,
    bool IsActive, string RowVersion, IReadOnlyList<DepartmentMembershipDto> Departments);
public sealed record NurseDto(Guid Id, Guid UserId, string FullName, string Email, Guid? DepartmentId,
    string? DepartmentName, bool IsActive, string RowVersion);

public sealed class StaffDirectoryConflictException(string message) : Exception(message);
public sealed class StaffDirectoryRuleException(string message) : Exception(message);

public interface IStaffDirectoryService
{
    Task<IReadOnlyList<StaffAccountDto>> GetAccountsAsync(string? search, CancellationToken ct);
    Task<StaffAccountDto> CreateAccountAsync(CreateStaffAccount request, CancellationToken ct);
    Task<StaffAccountDto> UpdateAccountAsync(UpdateStaffAccount request, CancellationToken ct);
    Task<StaffAccountDto> ChangeRoleAsync(ChangeStaffRole request, CancellationToken ct);
    Task ResetPasswordAsync(ResetStaffPassword request, CancellationToken ct);

    Task<IReadOnlyList<DepartmentDto>> GetDepartmentsAsync(CancellationToken ct);
    Task<DepartmentDto> CreateDepartmentAsync(CreateDepartment request, CancellationToken ct);
    Task<DepartmentDto> UpdateDepartmentAsync(UpdateDepartment request, CancellationToken ct);
    Task DeleteDepartmentAsync(DeleteDepartment request, CancellationToken ct);

    Task<IReadOnlyList<DoctorDto>> GetDoctorsAsync(CancellationToken ct);
    Task<DoctorDto> CreateDoctorAsync(CreateDoctorProfile request, CancellationToken ct);
    Task<DoctorDto> UpdateDoctorAsync(UpdateDoctorProfile request, CancellationToken ct);
    Task<DoctorDto> AssignDepartmentAsync(AssignDoctorDepartment request, CancellationToken ct);
    Task<DoctorDto> RemoveDepartmentAsync(RemoveDoctorDepartment request, CancellationToken ct);

    Task<IReadOnlyList<NurseDto>> GetNursesAsync(CancellationToken ct);
    Task<NurseDto> CreateNurseAsync(CreateNurseProfile request, CancellationToken ct);
    Task<NurseDto> UpdateNurseAsync(UpdateNurseProfile request, CancellationToken ct);
}

public sealed record GetStaffAccounts(string? Search) : IRequest<IReadOnlyList<StaffAccountDto>>;
public sealed record CreateStaffAccount(string FullName, string Email, string Password, string Role, string? Specialty = null) : IRequest<StaffAccountDto>;
public sealed record UpdateStaffAccount(Guid Id, string FullName, bool IsActive, string? Specialty = null) : IRequest<StaffAccountDto>;
public sealed record ChangeStaffRole(Guid Id, string Role, string? Specialty = null) : IRequest<StaffAccountDto>;
public sealed record ResetStaffPassword(Guid Id, string NewPassword) : IRequest;

public sealed record GetDepartments : IRequest<IReadOnlyList<DepartmentDto>>;
public sealed record CreateDepartment(string Name, string? Description) : IRequest<DepartmentDto>;
public sealed record UpdateDepartment(Guid Id, string Name, string? Description, bool IsActive, string RowVersion) : IRequest<DepartmentDto>;
public sealed record DeleteDepartment(Guid Id, string RowVersion) : IRequest;

public sealed record GetDoctors : IRequest<IReadOnlyList<DoctorDto>>;
public sealed record CreateDoctorProfile(Guid UserId, string Specialty) : IRequest<DoctorDto>;
public sealed record UpdateDoctorProfile(Guid Id, string Specialty, bool IsActive, string RowVersion) : IRequest<DoctorDto>;
public sealed record AssignDoctorDepartment(Guid DoctorId, Guid DepartmentId) : IRequest<DoctorDto>;
public sealed record RemoveDoctorDepartment(Guid DoctorId, Guid DepartmentId) : IRequest<DoctorDto>;

public sealed record GetNurses : IRequest<IReadOnlyList<NurseDto>>;
public sealed record CreateNurseProfile(Guid UserId, Guid? DepartmentId) : IRequest<NurseDto>;
public sealed record UpdateNurseProfile(Guid Id, Guid? DepartmentId, bool IsActive, string RowVersion) : IRequest<NurseDto>;
