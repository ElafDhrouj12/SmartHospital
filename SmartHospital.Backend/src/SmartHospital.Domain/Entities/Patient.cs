using SmartHospital.Domain.Common;
namespace SmartHospital.Domain.Entities;

public sealed class Patient : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public DateOnly? DateOfBirth { get; set; }
    public string? Gender { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? EmergencyContactName { get; set; }
    public string? EmergencyContactPhone { get; set; }
    public bool IsTemporary { get; set; }
    public Guid CreatedByUserId { get; set; }
    public Guid? UpdatedByUserId { get; set; }
    public Guid? ArchivedByUserId { get; set; }
    public byte[] RowVersion { get; set; } = [];
}