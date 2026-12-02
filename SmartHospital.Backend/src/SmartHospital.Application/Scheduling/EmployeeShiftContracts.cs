namespace SmartHospital.Application.Scheduling;
public sealed record EmployeeShiftDto(Guid Id,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,string RowVersion,Guid? DepartmentId=null, string? DepartmentName=null,Guid? DoctorId=null,string? DoctorName=null,string? Notes=null);
public sealed record EmployeeShiftInput(int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,Guid? DepartmentId=null,Guid? DoctorId=null,string? Notes=null);
public sealed record EmployeeShiftChange(int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,string RowVersion,Guid? DepartmentId=null,Guid? DoctorId=null,string? Notes=null);
public sealed record WeeklyShiftEntry(Guid? Id,string? RowVersion,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,Guid? DepartmentId=null,Guid? DoctorId=null,string? Notes=null);
public sealed record WeeklyShiftVersion(Guid Id,string RowVersion);
public sealed record WeeklyShiftInput(IReadOnlyList<WeeklyShiftEntry> Shifts,IReadOnlyList<WeeklyShiftVersion> Original);
public interface IEmployeeShiftService
{
 Task<IReadOnlyList<EmployeeShiftDto>> List(Guid? userId,CancellationToken ct);
 Task<EmployeeShiftDto> Add(Guid userId,EmployeeShiftInput input,CancellationToken ct);
 Task<EmployeeShiftDto> Update(Guid userId,Guid id,EmployeeShiftChange input,CancellationToken ct);
 Task<IReadOnlyList<EmployeeShiftDto>> SaveWeek(Guid userId,WeeklyShiftInput input,CancellationToken ct);
 Task Remove(Guid userId,Guid id,string version,CancellationToken ct);
}