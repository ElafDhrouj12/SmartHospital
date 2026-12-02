using FluentValidation;
using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;

namespace SmartHospital.Application.Patients.Commands;

public sealed record UpdateArchivedPatientCommand(
    Guid Id, string FullName, DateOnly? DateOfBirth, string? Gender,
    string? Phone, string? Address, string? EmergencyContactName,
    string? EmergencyContactPhone, string RowVersion) : IRequest<PatientDto>;

public sealed class UpdateArchivedPatientValidator : AbstractValidator<UpdateArchivedPatientCommand>
{
    public UpdateArchivedPatientValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.DateOfBirth)
            .Must(x => x == null || x <= DateOnly.FromDateTime(DateTime.UtcNow))
            .WithMessage("Date of birth cannot be in the future.");
        RuleFor(x => x.Gender).MaximumLength(30);
        RuleFor(x => x.Phone).MaximumLength(30);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.EmergencyContactName).MaximumLength(150);
        RuleFor(x => x.EmergencyContactPhone).MaximumLength(30);
        RuleFor(x => x.RowVersion).Must(PatientRowVersion.IsValid)
            .WithMessage("Refresh the archived patient before editing.");
    }
}

public sealed class UpdateArchivedPatientHandler(
    IPatientArchiveWriteService archiveStore,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser
) : IRequestHandler<UpdateArchivedPatientCommand, PatientDto>
{
    public async Task<PatientDto> Handle(UpdateArchivedPatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid actor || !currentUser.IsInRole(StaffRoles.Admin))
            throw new UnauthorizedAccessException("Only administrators can edit archived profiles.");

        var patient = await archiveStore.GetArchivedForUpdateAsync(request.Id, cancellationToken)
            ?? throw new KeyNotFoundException("Archived patient not found.");
        if (!patient.RowVersion.SequenceEqual(Convert.FromBase64String(request.RowVersion)))
            throw new PatientEditConflictException();

        patient.FullName = request.FullName.Trim();
        patient.DateOfBirth = request.DateOfBirth;
        patient.Gender = request.Gender?.Trim();
        patient.Phone = request.Phone?.Trim();
        patient.Address = request.Address?.Trim();
        patient.EmergencyContactName = request.EmergencyContactName?.Trim();
        patient.EmergencyContactPhone = request.EmergencyContactPhone?.Trim();
        patient.UpdatedAt = DateTime.UtcNow;
        patient.UpdatedByUserId = actor;
        await archiveStore.RecordEventAsync(patient.Id, actor, "ArchiveEdited", cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new PatientDto(patient.Id, patient.FullName, patient.DateOfBirth, patient.Gender,
            patient.Phone, patient.Address, patient.EmergencyContactName,
            patient.EmergencyContactPhone, patient.CreatedAt, patient.CreatedByUserId,
            patient.IsTemporary, true, patient.UpdatedAt, patient.DeletedAt,
            Convert.ToBase64String(patient.RowVersion));
    }
}
