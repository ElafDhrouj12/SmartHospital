using SmartHospital.Domain.Common;

namespace SmartHospital.Domain.Entities;

public sealed class DoctorSchedule : BaseEntity
{
    public string? Notes { get; set; }
    public Guid DoctorId { get; set; }
    public Guid? DepartmentId { get; set; }
    public int DayOfWeek { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public bool IsActive { get; set; } = true;
    public byte[] RowVersion { get; set; } = [];
}
public sealed class DoctorDutyAssignment : BaseEntity
{
    public Guid DoctorId { get; set; }
    public Guid DepartmentId { get; set; }
    public DateOnly DutyDate { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public string DutyType { get; set; } = "Emergency";
    public byte[] RowVersion { get; set; } = [];
}
public sealed class EmployeeLeaveRequest : BaseEntity
{
    public Guid EmployeeUserId { get; set; }
    public DateTime StartUtc { get; set; }
    public DateTime EndUtc { get; set; }
    public string LeaveType { get; set; } = "Vacation";
    public string Reason { get; set; } = "";
    public string Status { get; set; } = "Pending";
    public Guid? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewNote { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
public sealed class HospitalNotification
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RecipientUserId { get; set; }
    public string Type { get; set; } = "";
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public string? TargetPath { get; set; }
    public Guid? RelatedEntityId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ReadAtUtc { get; set; }
}
