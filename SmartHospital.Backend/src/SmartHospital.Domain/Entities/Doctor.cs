using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class Doctor : BaseEntity
{
    public Guid UserId { get; set; }
    public string Specialty { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public byte[] RowVersion { get; set; } = [];
}
