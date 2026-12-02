namespace SmartHospital.Application.Facilities;

/// <summary>Administrative archive state; clinical histories remain append-only.</summary>
public sealed record ArchiveItemDto(Guid Id, string Name, string Detail, string Category,
    DateTime? ArchivedAt, bool Inactive, string? RowVersion);

public interface IArchiveCatalogService
{
    Task<IReadOnlyList<ArchiveItemDto>> ListAsync(string category, CancellationToken ct);
    Task ArchiveAsync(string category, Guid id, string? rowVersion, CancellationToken ct);
    Task RestoreAsync(string category, Guid id, string? rowVersion, CancellationToken ct);
}
