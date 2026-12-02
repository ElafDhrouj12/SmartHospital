using MediatR;

namespace SmartHospital.Application.Diagnostics;

public sealed record GetSystemStatusQuery : IRequest<SystemStatusResponse>;

public sealed record SystemStatusResponse(string Service, string Status, DateTimeOffset CheckedAt);

public sealed class GetSystemStatusQueryHandler : IRequestHandler<GetSystemStatusQuery, SystemStatusResponse>
{
    public Task<SystemStatusResponse> Handle(GetSystemStatusQuery request, CancellationToken cancellationToken)
        => Task.FromResult(new SystemStatusResponse("SmartHospital.API", "ok", DateTimeOffset.UtcNow));
}