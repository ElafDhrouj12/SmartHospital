using System.Security.Claims;
using SmartHospital.Application.Abstractions.Security;

namespace SmartHospital.API;

public sealed class HttpCurrentUser(IHttpContextAccessor httpContextAccessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => httpContextAccessor.HttpContext?.User;
    public Guid? Id => Guid.TryParse(Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
    public bool IsInRole(string role) => Principal?.IsInRole(role) == true;
}