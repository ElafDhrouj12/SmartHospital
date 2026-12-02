using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using FluentValidation;
using SmartHospital.Application.Security;

namespace SmartHospital.Application.Staff;

public sealed class GetStaffAccountsHandler(IStaffDirectoryService service) : IRequestHandler<GetStaffAccounts, IReadOnlyList<StaffAccountDto>>
{
    public Task<IReadOnlyList<StaffAccountDto>> Handle(GetStaffAccounts request, CancellationToken cancellationToken)
        => service.GetAccountsAsync(request.Search, cancellationToken);
}

public sealed class CreateStaffAccountHandler(IStaffDirectoryService service, IUnitOfWork unitOfWork) : IRequestHandler<CreateStaffAccount, StaffAccountDto>
{
    public async Task<StaffAccountDto> Handle(CreateStaffAccount request, CancellationToken cancellationToken)
    {
        await using var transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var result = await service.CreateAccountAsync(request, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}

public sealed class UpdateStaffAccountHandler(IStaffDirectoryService service) : IRequestHandler<UpdateStaffAccount, StaffAccountDto>
{
    public Task<StaffAccountDto> Handle(UpdateStaffAccount request, CancellationToken cancellationToken)
        => service.UpdateAccountAsync(request, cancellationToken);
}

public sealed class ChangeStaffRoleHandler(IStaffDirectoryService service, IUnitOfWork unitOfWork) : IRequestHandler<ChangeStaffRole, StaffAccountDto>
{
    public async Task<StaffAccountDto> Handle(ChangeStaffRole request, CancellationToken cancellationToken)
    {
        await using var transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var result = await service.ChangeRoleAsync(request, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}

public sealed class GetDepartmentsHandler(IStaffDirectoryService service) : IRequestHandler<GetDepartments, IReadOnlyList<DepartmentDto>>
{
    public Task<IReadOnlyList<DepartmentDto>> Handle(GetDepartments request, CancellationToken cancellationToken)
        => service.GetDepartmentsAsync(cancellationToken);
}

public sealed class CreateDepartmentHandler(IStaffDirectoryService service) : IRequestHandler<CreateDepartment, DepartmentDto>
{
    public Task<DepartmentDto> Handle(CreateDepartment request, CancellationToken cancellationToken)
        => service.CreateDepartmentAsync(request, cancellationToken);
}

public sealed class UpdateDepartmentHandler(IStaffDirectoryService service) : IRequestHandler<UpdateDepartment, DepartmentDto>
{
    public Task<DepartmentDto> Handle(UpdateDepartment request, CancellationToken cancellationToken)
        => service.UpdateDepartmentAsync(request, cancellationToken);
}

public sealed class DeleteDepartmentHandler(IStaffDirectoryService service) : IRequestHandler<DeleteDepartment>
{
    public Task Handle(DeleteDepartment request,CancellationToken ct) => service.DeleteDepartmentAsync(request,ct);
}
public sealed class DeleteDepartmentValidator : AbstractValidator<DeleteDepartment>
{
    public DeleteDepartmentValidator()
    {
        RuleFor(x=>x.Id).NotEmpty();
        RuleFor(x=>x.RowVersion).Must(UpdateDepartmentValidator.IsRowVersion);
    }
}
public sealed class GetDoctorsHandler(IStaffDirectoryService service) : IRequestHandler<GetDoctors, IReadOnlyList<DoctorDto>>
{
    public Task<IReadOnlyList<DoctorDto>> Handle(GetDoctors request, CancellationToken cancellationToken)
        => service.GetDoctorsAsync(cancellationToken);
}

public sealed class CreateDoctorProfileHandler(IStaffDirectoryService service) : IRequestHandler<CreateDoctorProfile, DoctorDto>
{
    public Task<DoctorDto> Handle(CreateDoctorProfile request, CancellationToken cancellationToken)
        => service.CreateDoctorAsync(request, cancellationToken);
}

public sealed class UpdateDoctorProfileHandler(IStaffDirectoryService service) : IRequestHandler<UpdateDoctorProfile, DoctorDto>
{
    public Task<DoctorDto> Handle(UpdateDoctorProfile request, CancellationToken cancellationToken)
        => service.UpdateDoctorAsync(request, cancellationToken);
}

public sealed class AssignDoctorDepartmentHandler(IStaffDirectoryService service) : IRequestHandler<AssignDoctorDepartment, DoctorDto>
{
    public Task<DoctorDto> Handle(AssignDoctorDepartment request, CancellationToken cancellationToken)
        => service.AssignDepartmentAsync(request, cancellationToken);
}

public sealed class RemoveDoctorDepartmentHandler(IStaffDirectoryService service) : IRequestHandler<RemoveDoctorDepartment, DoctorDto>
{
    public Task<DoctorDto> Handle(RemoveDoctorDepartment request, CancellationToken cancellationToken)
        => service.RemoveDepartmentAsync(request, cancellationToken);
}

public sealed class GetNursesHandler(IStaffDirectoryService service) : IRequestHandler<GetNurses, IReadOnlyList<NurseDto>>
{
    public Task<IReadOnlyList<NurseDto>> Handle(GetNurses request, CancellationToken cancellationToken)
        => service.GetNursesAsync(cancellationToken);
}

public sealed class CreateNurseProfileHandler(IStaffDirectoryService service) : IRequestHandler<CreateNurseProfile, NurseDto>
{
    public Task<NurseDto> Handle(CreateNurseProfile request, CancellationToken cancellationToken)
        => service.CreateNurseAsync(request, cancellationToken);
}

public sealed class UpdateNurseProfileHandler(IStaffDirectoryService service) : IRequestHandler<UpdateNurseProfile, NurseDto>
{
    public Task<NurseDto> Handle(UpdateNurseProfile request, CancellationToken cancellationToken)
        => service.UpdateNurseAsync(request, cancellationToken);
}

public sealed class ResetStaffPasswordHandler(IStaffDirectoryService service, IUnitOfWork unitOfWork) : IRequestHandler<ResetStaffPassword>
{
    public async Task Handle(ResetStaffPassword request, CancellationToken cancellationToken)
    {
        await using var transaction = await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            await service.ResetPasswordAsync(request, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}

public sealed class CreateStaffAccountValidator : AbstractValidator<CreateStaffAccount>
{
    public CreateStaffAccountValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(12).MaximumLength(200);
        RuleFor(x => x.Role).Must(ValidRole).WithMessage("Unknown staff role.");
        RuleFor(x => x.Specialty).NotEmpty().MaximumLength(140).When(x => x.Role == StaffRoles.Doctor);
    }
    private static bool ValidRole(string role) => role is StaffRoles.Admin or StaffRoles.Doctor
        or StaffRoles.Nurse or StaffRoles.Receptionist;
}
public sealed class UpdateStaffAccountValidator : AbstractValidator<UpdateStaffAccount>
{
    public UpdateStaffAccountValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
    }
}
public sealed class ChangeStaffRoleValidator : AbstractValidator<ChangeStaffRole>
{
    public ChangeStaffRoleValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Role).Must(x => x is StaffRoles.Admin or StaffRoles.Doctor
            or StaffRoles.Nurse or StaffRoles.Receptionist);
    }
}
public sealed class ResetStaffPasswordValidator : AbstractValidator<ResetStaffPassword>
{
    public ResetStaffPasswordValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.NewPassword).NotEmpty().MinimumLength(12).MaximumLength(200);
    }
}
public sealed class CreateDepartmentValidator : AbstractValidator<CreateDepartment>
{
    public CreateDepartmentValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(500);
    }
}
public sealed class UpdateDepartmentValidator : AbstractValidator<UpdateDepartment>
{
    public UpdateDepartmentValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(500);
        RuleFor(x => x.RowVersion).Must(IsRowVersion);
    }
    internal static bool IsRowVersion(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return false;
        try { return Convert.FromBase64String(text).Length == 8; }
        catch (FormatException) { return false; }
    }
}
public sealed class CreateDoctorProfileValidator : AbstractValidator<CreateDoctorProfile>
{
    public CreateDoctorProfileValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Specialty).NotEmpty().MaximumLength(140);
    }
}
public sealed class UpdateDoctorProfileValidator : AbstractValidator<UpdateDoctorProfile>
{
    public UpdateDoctorProfileValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Specialty).NotEmpty().MaximumLength(140);
        RuleFor(x => x.RowVersion).Must(UpdateDepartmentValidator.IsRowVersion);
    }
}
public sealed class CreateNurseProfileValidator : AbstractValidator<CreateNurseProfile>
{
    public CreateNurseProfileValidator() => RuleFor(x => x.UserId).NotEmpty();
}
public sealed class UpdateNurseProfileValidator : AbstractValidator<UpdateNurseProfile>
{
    public UpdateNurseProfileValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.RowVersion).Must(UpdateDepartmentValidator.IsRowVersion);
    }
}
public sealed class AssignDoctorDepartmentValidator : AbstractValidator<AssignDoctorDepartment>
{
    public AssignDoctorDepartmentValidator()
    {
        RuleFor(x => x.DoctorId).NotEmpty();
        RuleFor(x => x.DepartmentId).NotEmpty();
    }
}
public sealed class RemoveDoctorDepartmentValidator : AbstractValidator<RemoveDoctorDepartment>
{
    public RemoveDoctorDepartmentValidator()
    {
        RuleFor(x => x.DoctorId).NotEmpty();
        RuleFor(x => x.DepartmentId).NotEmpty();
    }
}
