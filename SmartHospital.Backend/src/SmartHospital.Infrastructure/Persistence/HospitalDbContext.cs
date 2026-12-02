using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class HospitalDbContext(DbContextOptions<HospitalDbContext> options)
    : IdentityDbContext<HospitalUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<PatientArchiveEvent> PatientArchiveEvents => Set<PatientArchiveEvent>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Doctor> Doctors => Set<Doctor>();
    public DbSet<Nurse> Nurses => Set<Nurse>();
    public DbSet<DoctorDepartment> DoctorDepartments => Set<DoctorDepartment>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<Bed> Beds => Set<Bed>();
    public DbSet<DoctorActivity> DoctorActivities => Set<DoctorActivity>();
    public DbSet<DoctorSchedule> DoctorSchedules => Set<DoctorSchedule>();
    public DbSet<DoctorDutyAssignment> DoctorDutyAssignments => Set<DoctorDutyAssignment>();
    public DbSet<EmployeeLeaveRequest> EmployeeLeaveRequests => Set<EmployeeLeaveRequest>();
    public DbSet<HospitalNotification> HospitalNotifications => Set<HospitalNotification>();
    public DbSet<StaffReferral> StaffReferrals => Set<StaffReferral>();
    public DbSet<NurseShift> NurseShifts => Set<NurseShift>();

    public DbSet<EmergencyCase> EmergencyCases => Set<EmergencyCase>();
    public DbSet<Admission> Admissions => Set<Admission>();
    public DbSet<EmployeeShift> EmployeeShifts => Set<EmployeeShift>();
    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(HospitalDbContext).Assembly);
        builder.Entity<HospitalUser>().Property(x => x.FullName).HasMaxLength(150).IsRequired();
    }
}