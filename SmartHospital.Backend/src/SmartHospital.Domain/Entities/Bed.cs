using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class Bed : BaseEntity
{
    public Guid RoomId { get; set; }
    public string Label { get; set; } = string.Empty;
    public string Status { get; set; } = "Available";
    public byte[] RowVersion { get; set; } = [];
}
