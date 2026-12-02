using FluentValidation;
using MediatR;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Application.Patients.Commands;

public sealed record UpdatePatientCommand(
    Guid Id, string FullName, DateOnly? DateOfBirth,
    string? Gender, string? Phone, string? Address,
    string? EmergencyContactName, string? EmergencyContactPhone,
    string RowVersion, bool CompleteTemporary = false,
    bool ConfirmPossibleDuplicate = false
) : IRequest<PatientDto>;

public sealed class UpdatePatientValidator : AbstractValidator<UpdatePatientCommand>
{
    public UpdatePatientValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.DateOfBirth)
            .Must(value => value == null || value <= DateOnly.FromDateTime(DateTime.UtcNow))
            .WithMessage("Date of birth cannot be in the future.");
        RuleFor(x => x.Gender).MaximumLength(30);
        RuleFor(x => x.Phone).MaximumLength(30);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.EmergencyContactName).MaximumLength(150);
        RuleFor(x => x.EmergencyContactPhone).MaximumLength(30);
        RuleFor(x => x.RowVersion).Must(PatientRowVersion.IsValid)
            .WithMessage("A valid row version is required. Refresh patient details.");
        When(x => x.CompleteTemporary, () =>
            RuleFor(x => x.FullName).Must(name => !name.Trim().StartsWith("Unidentified Patient", StringComparison.OrdinalIgnoreCase))
                .WithMessage("Enter the patient's actual name before completing registration."));
    }
}

public static class PatientRowVersion
{
    public static bool IsValid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        try { return Convert.FromBase64String(value).Length == 8; }
        catch (FormatException) { return false; }
    }
}

public sealed class UpdatePatientCommandHandler(
    IRepository<Patient> repository,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IPatientReadService patientRead
) : IRequestHandler<UpdatePatientCommand, PatientDto>
{
    public async Task<PatientDto> Handle(UpdatePatientCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.Id is not Guid actorId ||
            !(currentUser.IsInRole(StaffRoles.Admin) || currentUser.IsInRole(StaffRoles.Doctor) || currentUser.IsInRole(StaffRoles.Nurse)))
            throw new UnauthorizedAccessException("Only administrators, doctors and nurses can correct patient details.");

        var patient = await repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new KeyNotFoundException("Patient does not exist or was archived.");
        if (!patient.RowVersion.SequenceEqual(Convert.FromBase64String(request.RowVersion)))
            throw new PatientEditConflictException();
        if (request.CompleteTemporary && !patient.IsTemporary)
            throw new ValidationException("Patient registration is already complete.");

        if (!request.ConfirmPossibleDuplicate)
        {
            var matches = await patientRead.FindPossibleDuplicatesAsync(
                request.FullName, request.DateOfBirth, request.Phone, patient.Id, cancellationToken);
            if (matches.Count > 0) throw new PatientPossibleDuplicateException(matches);
        }

        patient.FullName = request.FullName.Trim();
        patient.DateOfBirth = request.DateOfBirth;
        patient.Gender = request.Gender?.Trim();
        patient.Phone = request.Phone?.Trim();
        patient.Address = request.Address?.Trim();
        patient.EmergencyContactName = request.EmergencyContactName?.Trim();
        patient.EmergencyContactPhone = request.EmergencyContactPhone?.Trim();
        patient.IsTemporary = patient.IsTemporary && !request.CompleteTemporary;
        patient.UpdatedByUserId = actorId;
        patient.UpdatedAt = DateTime.UtcNow;
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new PatientDto(patient.Id, patient.FullName, patient.DateOfBirth, patient.Gender,
            patient.Phone, patient.Address, patient.EmergencyContactName,
            patient.EmergencyContactPhone, patient.CreatedAt, patient.CreatedByUserId,
            patient.IsTemporary, false, patient.UpdatedAt, patient.DeletedAt,
            Convert.ToBase64String(patient.RowVersion));
    }
}