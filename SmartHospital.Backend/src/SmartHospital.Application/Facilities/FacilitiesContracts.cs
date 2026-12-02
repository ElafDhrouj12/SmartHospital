using MediatR;

namespace SmartHospital.Application.Facilities;

public sealed record RoomDto(Guid Id, Guid DepartmentId, string DepartmentName, string Name,
    int Capacity, int BedCount, bool IsActive, bool IsSuite, string RowVersion);
public sealed record BedDto(Guid Id, Guid RoomId, string RoomName, Guid DepartmentId,
    string DepartmentName, string Label, string Status, string RowVersion);
public sealed record DoctorActivityDto(Guid Id, Guid DoctorId, Guid PatientId, string PatientName,
    string ActivityType, string Title, string? Notes, DateTime PerformedAt,
    DateTime CreatedAt, Guid RecordedByUserId);

public interface IFacilityDirectoryService
{
    Task<IReadOnlyList<RoomDto>> RoomsAsync(CancellationToken ct);
    Task<RoomDto> CreateRoomAsync(CreateRoom request, CancellationToken ct);
    Task<RoomDto> UpdateRoomAsync(UpdateRoom request, CancellationToken ct);
    Task DeleteRoomAsync(DeleteRoom request, CancellationToken ct);
    Task<IReadOnlyList<BedDto>> BedsAsync(CancellationToken ct);
    Task<BedDto> CreateBedAsync(CreateBed request, CancellationToken ct);
    Task<BedDto> UpdateBedAsync(UpdateBed request, CancellationToken ct);
    Task DeleteBedAsync(DeleteBed request, CancellationToken ct);
}
public interface IDoctorActivityService
{
    Task<IReadOnlyList<DoctorActivityDto>> ListAsync(Guid doctorId, CancellationToken ct);
    Task<DoctorActivityDto> CreateAsync(CreateDoctorActivity request, CancellationToken ct);
}

public sealed record GetRooms : IRequest<IReadOnlyList<RoomDto>>;
public sealed record CreateRoom(Guid DepartmentId, string Name, int Capacity, bool IsSuite = false) : IRequest<RoomDto>;
public sealed record UpdateRoom(Guid Id, string Name, int Capacity, bool IsActive, string RowVersion, bool IsSuite = false) : IRequest<RoomDto>;
public sealed record DeleteRoom(Guid Id, string RowVersion) : IRequest;
public sealed record GetBeds : IRequest<IReadOnlyList<BedDto>>;
public sealed record CreateBed(Guid RoomId, string Label, string Status) : IRequest<BedDto>;
public sealed record UpdateBed(Guid Id, string Label, string Status, string RowVersion) : IRequest<BedDto>;
public sealed record DeleteBed(Guid Id, string RowVersion) : IRequest;
public sealed record GetDoctorActivities(Guid DoctorId) : IRequest<IReadOnlyList<DoctorActivityDto>>;
public sealed record CreateDoctorActivity(Guid DoctorId, Guid PatientId,
    string ActivityType, string Title, string? Notes, DateTime PerformedAt) : IRequest<DoctorActivityDto>;
