using FluentValidation;
using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;

namespace SmartHospital.Application.Patients.Commands;

public sealed record RestoreArchivedPatientCommand(
    Guid Id, string RowVersion, bool ConfirmPossibleDuplicate = false) : IRequest<PatientDto>;

public sealed class RestoreArchivedPatientValidator : AbstractValidator<RestoreArchivedPatientCommand>
{
    public RestoreArchivedPatientValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.RowVersion).Must(PatientRowVersion.IsValid)
            .WithMessage("Refresh the archived patient before restoring.");
    }
}

public sealed class RestoreArchivedPatientHandler(
    IPatientArchiveWriteService archiveStore,
    IPatientReadService patientRead,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser
) : IRequestHandler<RestoreArchivedPatientCommand, PatientDto>
{
    public async Task<PatientDto> Handle(RestoreArchivedPatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid actor || !currentUser.IsInRole(StaffRoles.Admin))
            throw new UnauthorizedAccessException("Only administrators can restore patient profiles.");

        var patient = await archiveStore.GetArchivedForUpdateAsync(request.Id, cancellationToken)
            ?? throw new KeyNotFoundException("Archived patient not found.");
        if (!patient.RowVersion.SequenceEqual(Convert.FromBase64String(request.RowVersion)))
            throw new PatientEditConflictException();

        if (!request.ConfirmPossibleDuplicate)
        {
            var possibleMatches = await patientRead.FindPossibleDuplicatesAsync(
                patient.FullName, patient.DateOfBirth, patient.Phone, patient.Id, cancellationToken);
            if (possibleMatches.Count != 0)
                throw new PatientPossibleDuplicateException(possibleMatches);
        }

        patient.DeletedAt = null;
        patient.UpdatedAt = DateTime.UtcNow;
        patient.UpdatedByUserId = actor;
        patient.ArchivedByUserId = null;
        await archiveStore.RecordEventAsync(patient.Id, actor, "Restored", cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return new PatientDto(patient.Id, patient.FullName, patient.DateOfBirth, patient.Gender,
            patient.Phone, patient.Address, patient.EmergencyContactName,
            patient.EmergencyContactPhone, patient.CreatedAt, patient.CreatedByUserId,
            patient.IsTemporary, false, patient.UpdatedAt, null,
            Convert.ToBase64String(patient.RowVersion));
    }
}
