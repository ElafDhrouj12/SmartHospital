using Microsoft.AspNetCore.Identity;
namespace SmartHospital.Infrastructure.Identity;
public sealed class HospitalUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}