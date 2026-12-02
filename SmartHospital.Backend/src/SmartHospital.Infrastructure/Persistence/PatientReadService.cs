using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Patients;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class PatientReadService(HospitalDbContext db) : IPatientReadService
{
    private static System.Linq.Expressions.Expression<Func<Patient, PatientDto>> Projection
        => x => new PatientDto(x.Id, x.FullName, x.DateOfBirth, x.Gender, x.Phone,
            x.Address, x.EmergencyContactName, x.EmergencyContactPhone,
            x.CreatedAt, x.CreatedByUserId, x.IsTemporary,
            x.DeletedAt != null, x.UpdatedAt, x.DeletedAt,
            Convert.ToBase64String(x.RowVersion));

    public Task<PatientDto?> GetByIdAsync(Guid id, bool includeArchived, CancellationToken cancellationToken)
    {
        var query = includeArchived ? db.Patients.IgnoreQueryFilters() : db.Patients;
        return query.AsNoTracking().Where(x => x.Id == id)
            .Select(Projection).FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<PagedPatients> SearchAsync(
        string? search, int page, int pageSize, bool archived, CancellationToken cancellationToken)
    {
        var query = archived
            ? db.Patients.IgnoreQueryFilters().Where(x => x.DeletedAt != null).AsNoTracking()
            : db.Patients.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(x => x.FullName.Contains(term) ||
                (x.Phone != null && x.Phone.Contains(term)));
        }
        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(x => x.FullName).ThenBy(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(Projection).ToListAsync(cancellationToken);
        return new PagedPatients(items, total, page, pageSize);
    }

    public async Task<IReadOnlyList<PossibleDuplicateDto>> FindPossibleDuplicatesAsync(
        string? fullName, DateOnly? dateOfBirth, string? phone,
        Guid? excludePatientId, CancellationToken cancellationToken)
    {
        var normalizedPhone = phone?.Trim();
        var normalizedName = fullName?.Trim().ToUpperInvariant();
        var hasPhone = !string.IsNullOrWhiteSpace(normalizedPhone);
        var hasNameAndBirthDate = !string.IsNullOrWhiteSpace(normalizedName) && dateOfBirth.HasValue;
        if (!hasPhone && !hasNameAndBirthDate) return [];

        var matches = db.Patients.AsNoTracking().Where(x => !x.IsTemporary);
        if (excludePatientId.HasValue)
            matches = matches.Where(x => x.Id != excludePatientId.Value);

        matches = matches.Where(x =>
            (hasPhone && x.Phone != null && x.Phone == normalizedPhone) ||
            (hasNameAndBirthDate && x.DateOfBirth == dateOfBirth &&
                x.FullName.ToUpper() == normalizedName));

        return await matches.OrderBy(x => x.FullName).Take(5)
            .Select(x => new PossibleDuplicateDto(x.Id, x.FullName,
                x.DateOfBirth, x.Phone, x.IsTemporary)).ToListAsync(cancellationToken);
    }
}