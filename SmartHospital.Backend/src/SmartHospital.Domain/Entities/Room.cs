using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class Room : BaseEntity
{
    public Guid DepartmentId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public bool IsSuite { get; set; }
    public bool IsActive { get; set; } = true;
    public byte[] RowVersion { get; set; } = [];
}
