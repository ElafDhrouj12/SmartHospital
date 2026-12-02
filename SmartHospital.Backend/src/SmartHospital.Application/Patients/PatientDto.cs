namespace SmartHospital.Application.Patients;

public sealed record PatientDto(
    Guid Id, string FullName, DateOnly? DateOfBirth, string? Gender,
    string? Phone, string? Address, string? EmergencyContactName,
    string? EmergencyContactPhone, DateTime CreatedAt, Guid CreatedByUserId,
    bool IsTemporary, bool IsArchived, DateTime? UpdatedAt, DateTime? ArchivedAt,
    string RowVersion);

public sealed record PagedPatients(
    IReadOnlyList<PatientDto> Items, int TotalCount, int Page, int PageSize);

public sealed record PossibleDuplicateDto(Guid Id, string FullName,
    DateOnly? DateOfBirth, string? Phone, bool IsTemporary);

public interface IPatientReadService
{
    Task<PatientDto?> GetByIdAsync(Guid id, bool includeArchived, CancellationToken cancellationToken);
    Task<PagedPatients> SearchAsync(string? search, int page, int pageSize,
        bool archived, CancellationToken cancellationToken);
    Task<IReadOnlyList<PossibleDuplicateDto>> FindPossibleDuplicatesAsync(
        string? fullName, DateOnly? dateOfBirth, string? phone,
        Guid? excludePatientId, CancellationToken cancellationToken);
}

public sealed class PatientPossibleDuplicateException(IReadOnlyList<PossibleDuplicateDto> matches)
    : Exception("Possible matching patient records exist. Confirm before registering another.")
{
    public IReadOnlyList<PossibleDuplicateDto> Matches { get; } = matches;
}

public sealed class PatientEditConflictException()
    : Exception("The patient was updated by another staff member. Refresh and try again.");
