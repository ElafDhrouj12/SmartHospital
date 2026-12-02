using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Patients;
using SmartHospital.Application.Staff;
using SmartHospital.Application.Facilities;
using SmartHospital.Application.Scheduling;
using SmartHospital.Infrastructure.Identity;
using SmartHospital.Infrastructure.Persistence;

namespace SmartHospital.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("SmartHospitalDb")
            ?? throw new InvalidOperationException("ConnectionStrings:SmartHospitalDb is required.");

        services.AddDbContext<HospitalDbContext>(options => options.UseSqlServer(connectionString));
        services.AddIdentityCore<HospitalUser>(options =>
        {
            options.Password.RequiredLength = 12;
            options.Password.RequireDigit = true;
            options.Password.RequireUppercase = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireNonAlphanumeric = true;
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            options.User.RequireUniqueEmail = true;
        })
        .AddRoles<IdentityRole<Guid>>()
        .AddEntityFrameworkStores<HospitalDbContext>()
        ;

        services.AddScoped(typeof(IRepository<>), typeof(EfRepository<>));
        services.AddScoped<IUnitOfWork, EfUnitOfWork>();
        services.AddScoped<IPatientReadService, PatientReadService>();
        services.AddScoped<IPatientArchiveWriteService, PatientArchiveWriteService>();
        services.AddScoped<IAuthenticationService, JwtAuthenticationService>();
        services.AddScoped<IStaffDirectoryService, StaffDirectoryService>();
        services.AddScoped<IStaffProfileService, StaffProfileService>();
        services.AddScoped<IFacilityDirectoryService, HospitalFacilitiesService>();
        services.AddScoped<IDoctorActivityService, HospitalFacilitiesService>();
        services.AddScoped<IArchiveCatalogService, ArchiveCatalogService>();
        services.AddScoped<ISchedulingService, SchedulingService>();
        services.AddScoped<IStaffCaseService, StaffCaseService>();
        services.AddScoped<IEmployeeShiftService, EmployeeShiftService>();
        services.AddScoped<IHospitalNotificationService, HospitalNotificationService>();
        services.AddScoped<IEmergencyWorkflow, EmergencyWorkflow>();
        return services;
    }
}