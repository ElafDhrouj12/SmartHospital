using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Persistence;

namespace SmartHospital.Infrastructure.Identity;

public sealed class DevelopmentStaffAccount
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
}

public static class DevelopmentStaffSeeder
{
    public static async Task SeedAsync(IServiceProvider provider, IConfiguration configuration)
    {
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<HospitalDbContext>();
        await db.Database.MigrateAsync();

        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var role in new[] { StaffRoles.Admin, StaffRoles.Receptionist, StaffRoles.Nurse, StaffRoles.Doctor })
        {
            if (!await roles.RoleExistsAsync(role))
            {
                var created = await roles.CreateAsync(new IdentityRole<Guid>(role));
                if (!created.Succeeded) throw new InvalidOperationException("Could not create staff roles.");
            }
        }

        var accounts = configuration.GetSection("DevStaffAccounts").GetChildren().Select(x => new DevelopmentStaffAccount { Email = x["Email"] ?? "", Password = x["Password"] ?? "", FullName = x["FullName"] ?? "", Role = x["Role"] ?? "" }).ToList();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<HospitalUser>>();
        foreach (var account in accounts)
        {
            var existing=await users.FindByEmailAsync(account.Email);
            if(existing is not null)
            {
                if(await users.IsInRoleAsync(existing,StaffRoles.Doctor)&&!await db.Doctors.IgnoreQueryFilters().AnyAsync(x=>x.UserId==existing.Id))
                    db.Doctors.Add(new Doctor{UserId=existing.Id,Specialty="Not specified (legacy)"});
                if(await users.IsInRoleAsync(existing,StaffRoles.Nurse)&&!await db.Nurses.IgnoreQueryFilters().AnyAsync(x=>x.UserId==existing.Id))
                    db.Nurses.Add(new Nurse{UserId=existing.Id});
                await db.SaveChangesAsync();continue;
            }
            if (!new[] { StaffRoles.Admin, StaffRoles.Receptionist, StaffRoles.Nurse, StaffRoles.Doctor }.Contains(account.Role))
                throw new InvalidOperationException("Unrecognized development staff role.");

            var user = new HospitalUser
            {
                Id = Guid.NewGuid(),
                UserName = account.Email,
                Email = account.Email,
                EmailConfirmed = true,
                FullName = account.FullName,
                IsActive = true
            };
            var created = await users.CreateAsync(user, account.Password);
            if (!created.Succeeded) throw new InvalidOperationException("Could not create development staff account.");
            var assigned = await users.AddToRoleAsync(user, account.Role);
            if (!assigned.Succeeded) throw new InvalidOperationException("Could not assign development staff role.");
            if(account.Role==StaffRoles.Doctor)db.Doctors.Add(new Doctor{UserId=user.Id,Specialty="Not specified (demo)"});
            if(account.Role==StaffRoles.Nurse)db.Nurses.Add(new Nurse{UserId=user.Id});
            await db.SaveChangesAsync();
        }
    }
}