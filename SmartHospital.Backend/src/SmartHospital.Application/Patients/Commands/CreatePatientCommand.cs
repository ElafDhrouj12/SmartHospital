using FluentValidation;
using SmartHospital.Application.Scheduling;
using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Application.Patients.Commands;

public sealed record CreatePatientCommand(
    string FullName, DateOnly? DateOfBirth,
    string? Gender, string? Phone, string? Address,
    string? EmergencyContactName, string? EmergencyContactPhone,
    bool ConfirmPossibleDuplicate = false, bool IsEmergency = false, string? ChiefComplaint = null
) : IRequest<PatientDto>;

public sealed class CreatePatientValidator : AbstractValidator<CreatePatientCommand>
{
    public CreatePatientValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.DateOfBirth)
            .Must(value => value is null || value <= DateOnly.FromDateTime(DateTime.UtcNow))
            .WithMessage("Date of birth cannot be in the future.");
        RuleFor(x => x.Gender).MaximumLength(30);
        RuleFor(x => x.Phone).MaximumLength(30);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.EmergencyContactName).MaximumLength(150);
        RuleFor(x => x.EmergencyContactPhone).MaximumLength(30);
    }
}

public sealed class CreatePatientCommandHandler(
    IRepository<Patient> repository,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IPatientReadService patientRead, IEmergencyWorkflow? emergency = null
) : IRequestHandler<CreatePatientCommand, PatientDto>
{
    public async Task<PatientDto> Handle(CreatePatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid actorId ||
            !(currentUser.IsInRole(StaffRoles.Doctor) || currentUser.IsInRole(StaffRoles.Nurse) || currentUser.IsInRole(StaffRoles.Receptionist)))
            throw new UnauthorizedAccessException("Only authorized registration staff can register patients.");

        if (!request.ConfirmPossibleDuplicate)
        {
            var matches = await patientRead.FindPossibleDuplicatesAsync(
                request.FullName, request.DateOfBirth, request.Phone, null, cancellationToken);
            if (matches.Count > 0) throw new PatientPossibleDuplicateException(matches);
        }

        var patient = new Patient
        {
            FullName = request.FullName.Trim(),
            DateOfBirth = request.DateOfBirth,
            Gender = request.Gender?.Trim(),
            Phone = request.Phone?.Trim(),
            Address = request.Address?.Trim(),
            EmergencyContactName = request.EmergencyContactName?.Trim(),
            EmergencyContactPhone = request.EmergencyContactPhone?.Trim(),
            CreatedByUserId = actorId,
            IsTemporary = false
        };
        if(request.IsEmergency)
        {
            if(emergency is null)throw new InvalidOperationException("Emergency service unavailable.");
            await using var tx=await unitOfWork.BeginTransactionAsync(cancellationToken);
            await repository.AddAsync(patient,cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            var caseId=await emergency.QueueArrival(patient.Id,request.ChiefComplaint,cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            await emergency.PublishArrival(caseId,cancellationToken);
        }
        else
        {
            await repository.AddAsync(patient,cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        return new PatientDto(patient.Id, patient.FullName, patient.DateOfBirth, patient.Gender,
            patient.Phone, patient.Address, patient.EmergencyContactName,
            patient.EmergencyContactPhone, patient.CreatedAt, patient.CreatedByUserId,
            patient.IsTemporary, false, patient.UpdatedAt, patient.DeletedAt,
            Convert.ToBase64String(patient.RowVersion));
    }
}