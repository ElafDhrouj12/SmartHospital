using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Application.Patients.Commands;

public sealed record CreateTemporaryPatientCommand : IRequest<PatientDto>;

public sealed class CreateTemporaryPatientCommandHandler(
    IRepository<Patient> repository,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser
) : IRequestHandler<CreateTemporaryPatientCommand, PatientDto>
{
    public async Task<PatientDto> Handle(CreateTemporaryPatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid nurseId || !currentUser.IsInRole(StaffRoles.Nurse))
            throw new UnauthorizedAccessException("Only nurses can register unidentified emergency patients.");

        var patient = new Patient
        {
            CreatedByUserId = nurseId,
            IsTemporary = true
        };
        patient.FullName = "Unidentified Patient " + patient.Id.ToString("N")[..8];

        await repository.AddAsync(patient, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new PatientDto(patient.Id, patient.FullName, null, null, null, null,
            null, null, patient.CreatedAt, patient.CreatedByUserId, true, false,
            null, null, Convert.ToBase64String(patient.RowVersion));
    }
}