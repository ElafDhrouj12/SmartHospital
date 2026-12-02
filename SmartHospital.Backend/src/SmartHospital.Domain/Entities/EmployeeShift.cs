using SmartHospital.Domain.Common;
namespace SmartHospital.Domain.Entities;
public sealed class EmployeeShift : BaseEntity
{
    public string? Notes { get; set; }
 public Guid UserId {get;set;}
 public Guid? DepartmentId {get;set;}
 public int DayOfWeek {get;set;}
 public TimeOnly StartTime {get;set;}
 public TimeOnly EndTime {get;set;}
 public byte[] RowVersion {get;set;}=[];
}