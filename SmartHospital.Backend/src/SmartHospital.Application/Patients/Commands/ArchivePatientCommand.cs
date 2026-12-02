using FluentValidation;
using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Application.Patients.Commands;

public sealed record ArchivePatientCommand(Guid Id, string RowVersion) : IRequest;

public sealed class ArchivePatientValidator : AbstractValidator<ArchivePatientCommand>
{
    public ArchivePatientValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.RowVersion).Must(PatientRowVersion.IsValid)
            .WithMessage("A valid row version is required.");
    }
}

public sealed class ArchivePatientHandler(
    IRepository<Patient> repository,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IPatientArchiveWriteService archiveStore
) : IRequestHandler<ArchivePatientCommand>
{
    public async Task Handle(ArchivePatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid actorId || !currentUser.IsInRole(StaffRoles.Admin))
            throw new UnauthorizedAccessException("Only administrators may archive patient profiles.");

        var patient = await repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new KeyNotFoundException("Patient does not exist or is already archived.");
        if (!patient.RowVersion.SequenceEqual(Convert.FromBase64String(request.RowVersion)))
            throw new PatientEditConflictException();

        patient.DeletedAt = DateTime.UtcNow;
        patient.ArchivedByUserId = actorId;
        patient.UpdatedAt = patient.DeletedAt;
        patient.UpdatedByUserId = actorId;
        await archiveStore.RecordEventAsync(patient.Id, actorId, "Archived", cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
