using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class Nurse : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid? DepartmentId { get; set; }
    public bool IsActive { get; set; } = true;
    public byte[] RowVersion { get; set; } = [];
}
