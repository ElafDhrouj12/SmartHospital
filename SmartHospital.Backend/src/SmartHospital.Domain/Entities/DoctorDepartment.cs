using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class DoctorDepartment : BaseEntity
{
    public Guid DoctorId { get; set; }
    public Guid DepartmentId { get; set; }
}
