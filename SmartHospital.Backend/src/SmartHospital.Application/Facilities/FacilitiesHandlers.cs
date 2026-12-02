using MediatR;
using FluentValidation;

namespace SmartHospital.Application.Facilities;

public sealed class GetRoomsHandler(IFacilityDirectoryService service) : IRequestHandler<GetRooms,IReadOnlyList<RoomDto>>
{
    public Task<IReadOnlyList<RoomDto>> Handle(GetRooms request,CancellationToken ct) => service.RoomsAsync(ct);
}
public sealed class CreateRoomHandler(IFacilityDirectoryService service) : IRequestHandler<CreateRoom,RoomDto>
{
    public Task<RoomDto> Handle(CreateRoom request,CancellationToken ct) => service.CreateRoomAsync(request,ct);
}
public sealed class UpdateRoomHandler(IFacilityDirectoryService service) : IRequestHandler<UpdateRoom,RoomDto>
{
    public Task<RoomDto> Handle(UpdateRoom request,CancellationToken ct) => service.UpdateRoomAsync(request,ct);
}
public sealed class GetBedsHandler(IFacilityDirectoryService service) : IRequestHandler<GetBeds,IReadOnlyList<BedDto>>
{
    public Task<IReadOnlyList<BedDto>> Handle(GetBeds request,CancellationToken ct) => service.BedsAsync(ct);
}
public sealed class CreateBedHandler(IFacilityDirectoryService service) : IRequestHandler<CreateBed,BedDto>
{
    public Task<BedDto> Handle(CreateBed request,CancellationToken ct) => service.CreateBedAsync(request,ct);
}
public sealed class UpdateBedHandler(IFacilityDirectoryService service) : IRequestHandler<UpdateBed,BedDto>
{
    public Task<BedDto> Handle(UpdateBed request,CancellationToken ct) => service.UpdateBedAsync(request,ct);
}
public sealed class GetDoctorActivitiesHandler(IDoctorActivityService service) : IRequestHandler<GetDoctorActivities,IReadOnlyList<DoctorActivityDto>>
{
    public Task<IReadOnlyList<DoctorActivityDto>> Handle(GetDoctorActivities request,CancellationToken ct) => service.ListAsync(request.DoctorId,ct);
}
public sealed class CreateDoctorActivityHandler(IDoctorActivityService service) : IRequestHandler<CreateDoctorActivity,DoctorActivityDto>
{
    public Task<DoctorActivityDto> Handle(CreateDoctorActivity request,CancellationToken ct) => service.CreateAsync(request,ct);
}
public sealed class DeleteRoomHandler(IFacilityDirectoryService service) : IRequestHandler<DeleteRoom>
{
    public Task Handle(DeleteRoom request,CancellationToken ct) => service.DeleteRoomAsync(request,ct);
}
public sealed class DeleteBedHandler(IFacilityDirectoryService service) : IRequestHandler<DeleteBed>
{
    public Task Handle(DeleteBed request,CancellationToken ct) => service.DeleteBedAsync(request,ct);
}

public sealed class CreateRoomValidator : AbstractValidator<CreateRoom>
{
    public CreateRoomValidator()
    {
        RuleFor(x=>x.DepartmentId).NotEmpty();
        RuleFor(x=>x.Name).NotEmpty().MaximumLength(70);
        RuleFor(x=>x.Capacity).InclusiveBetween(1,30);
    }
}
public sealed class UpdateRoomValidator : AbstractValidator<UpdateRoom>
{
    public UpdateRoomValidator()
    {
        RuleFor(x=>x.Id).NotEmpty();
        RuleFor(x=>x.Name).NotEmpty().MaximumLength(70);
        RuleFor(x=>x.Capacity).InclusiveBetween(1,30);
        RuleFor(x=>x.RowVersion).Must(IsVersion);
    }
    internal static bool IsVersion(string? input)
    {
        if(string.IsNullOrWhiteSpace(input)) return false;
        try{return Convert.FromBase64String(input).Length==8;}
        catch(FormatException){return false;}
    }
}
public sealed class DeleteRoomValidator : AbstractValidator<DeleteRoom>
{
    public DeleteRoomValidator(){RuleFor(x=>x.Id).NotEmpty();RuleFor(x=>x.RowVersion).Must(UpdateRoomValidator.IsVersion);}
}
public sealed class CreateBedValidator : AbstractValidator<CreateBed>
{
    public CreateBedValidator()
    {
        RuleFor(x=>x.RoomId).NotEmpty();
        RuleFor(x=>x.Label).NotEmpty().MaximumLength(50);
        RuleFor(x=>x.Status).Must(x=>x is "Available" or "Maintenance")
            .WithMessage("Occupied status is set only by a hospital admission workflow.");
    }
}
public sealed class UpdateBedValidator : AbstractValidator<UpdateBed>
{
    public UpdateBedValidator()
    {
        RuleFor(x=>x.Id).NotEmpty();
        RuleFor(x=>x.Label).NotEmpty().MaximumLength(50);
        RuleFor(x=>x.Status).Must(x=>x is "Available" or "Maintenance");
        RuleFor(x=>x.RowVersion).Must(UpdateRoomValidator.IsVersion);
    }
}
public sealed class DeleteBedValidator : AbstractValidator<DeleteBed>
{
    public DeleteBedValidator(){RuleFor(x=>x.Id).NotEmpty();RuleFor(x=>x.RowVersion).Must(UpdateRoomValidator.IsVersion);}
}
public sealed class CreateDoctorActivityValidator : AbstractValidator<CreateDoctorActivity>
{
    public CreateDoctorActivityValidator()
    {
        RuleFor(x=>x.DoctorId).NotEmpty();
        RuleFor(x=>x.PatientId).NotEmpty();
        RuleFor(x=>x.ActivityType).Must(x=>x is "Examination" or "Procedure" or "Surgery" or "Consultation" or "Other");
        RuleFor(x=>x.Title).NotEmpty().MaximumLength(180);
        RuleFor(x=>x.Notes).MaximumLength(2000);
        RuleFor(x=>x.PerformedAt).Must(x=>x>new DateTime(2000,1,1,0,0,0,DateTimeKind.Utc) && x<=DateTime.UtcNow.AddMinutes(5))
            .WithMessage("Activity time must not be in the future.");
    }
}
