namespace SmartHospital.Application.Scheduling;

public sealed record StaffReferralDto(Guid Id,Guid PatientId,string PatientName,
    Guid AssignedToUserId,string AssigneeName,string AssigneeRole,
    string Reason,string Status,string? TreatmentNotes,DateTime CreatedAt,
    DateTime? CompletedAtUtc,string RowVersion);
public sealed record CreateStaffReferral(Guid PatientId,Guid AssignedToUserId,string Reason);
public sealed record CompleteStaffReferral(string TreatmentNotes,string RowVersion);
public sealed record NurseShiftDto(Guid Id,Guid NurseId,int DayOfWeek,
    TimeOnly StartTime,TimeOnly EndTime,string RowVersion,Guid? DepartmentId=null,string? DepartmentName=null,Guid? DoctorId=null,string? DoctorName=null,string? Notes=null);
public sealed record CreateNurseShift(Guid NurseId,int DayOfWeek,TimeOnly StartTime,TimeOnly EndTime,Guid? DepartmentId=null,Guid? DoctorId=null,string? Notes=null);

public interface IStaffCaseService
{
    Task<IReadOnlyList<StaffReferralDto>> Mine(string status,CancellationToken ct);
    Task<IReadOnlyList<StaffReferralDto>> All(CancellationToken ct);
    Task<StaffReferralDto> Get(Guid id,CancellationToken ct);
    Task<StaffReferralDto> Assign(CreateStaffReferral request,CancellationToken ct);
    Task<StaffReferralDto> Complete(Guid id,CompleteStaffReferral request,CancellationToken ct);
    Task<IReadOnlyList<NurseShiftDto>> NurseShifts(Guid nurseId,CancellationToken ct);
    Task<NurseShiftDto> AddNurseShift(CreateNurseShift request,CancellationToken ct);
}
