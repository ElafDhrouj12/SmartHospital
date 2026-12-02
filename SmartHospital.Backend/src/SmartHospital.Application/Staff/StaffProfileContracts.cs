using SmartHospital.Application.Scheduling;
namespace SmartHospital.Application.Staff;
public sealed record StaffCaseHistoryDto(Guid Id, Guid PatientId, string PatientName, string Kind, string Status, string? Description, string? Notes, DateTime RecordedAtUtc, int? Priority=null, int? Pulse=null,int? SystolicBp=null,int? DiastolicBp=null,int? RespiratoryRate=null,decimal? TemperatureC=null,int? OxygenPercent=null);
public sealed record StaffProfileDto(StaffAccountDto Account,string? Specialty,IReadOnlyList<EmployeeShiftDto> Shifts,IReadOnlyList<StaffCaseHistoryDto> Cases);
public interface IStaffProfileService
{
 Task<StaffProfileDto> Get(Guid userId,CancellationToken ct);
}
