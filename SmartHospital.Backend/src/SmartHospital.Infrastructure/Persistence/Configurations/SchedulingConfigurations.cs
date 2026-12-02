using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence.Configurations;

public sealed class DoctorScheduleConfiguration : IEntityTypeConfiguration<DoctorSchedule>
{
    public void Configure(EntityTypeBuilder<DoctorSchedule> b)
    {
        b.Property(x=>x.Notes).HasMaxLength(1000);
        b.HasKey(x=>x.Id);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.HasIndex(x=>new{x.DoctorId,x.DayOfWeek});
        b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
        b.ToTable(t=>t.HasCheckConstraint("CK_DoctorSchedule_Time","[StartTime]<[EndTime] AND [DayOfWeek] BETWEEN 0 AND 6"));
        b.HasQueryFilter(x=>x.DeletedAt==null);
    }
}
public sealed class DoctorDutyAssignmentConfiguration : IEntityTypeConfiguration<DoctorDutyAssignment>
{
    public void Configure(EntityTypeBuilder<DoctorDutyAssignment> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.DutyType).HasMaxLength(24).IsRequired();
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.HasIndex(x=>new{x.DoctorId,x.DutyDate});
        b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.ToTable(t=>t.HasCheckConstraint("CK_Duty_Time","[StartTime]<[EndTime]"));
        b.HasQueryFilter(x=>x.DeletedAt==null);
    }
}
public sealed class EmployeeLeaveRequestConfiguration : IEntityTypeConfiguration<EmployeeLeaveRequest>
{
    public void Configure(EntityTypeBuilder<EmployeeLeaveRequest> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.LeaveType).HasMaxLength(32).IsRequired();
        b.Property(x=>x.Reason).HasMaxLength(1000).IsRequired();
        b.Property(x=>x.Status).HasMaxLength(20).IsRequired();
        b.Property(x=>x.ReviewNote).HasMaxLength(1000);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.HasIndex(x=>new{x.EmployeeUserId,x.Status,x.StartUtc});
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.EmployeeUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.ReviewedByUserId).OnDelete(DeleteBehavior.Restrict);
        b.ToTable(t=>t.HasCheckConstraint("CK_Leave_Times","[StartUtc]<[EndUtc]"));
    }
}
public sealed class HospitalNotificationConfiguration : IEntityTypeConfiguration<HospitalNotification>
{
    public void Configure(EntityTypeBuilder<HospitalNotification> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.Type).HasMaxLength(60).IsRequired();
        b.Property(x=>x.Title).HasMaxLength(150).IsRequired();
        b.Property(x=>x.Message).HasMaxLength(500).IsRequired();
        b.Property(x=>x.TargetPath).HasMaxLength(240);
        b.HasIndex(x=>new{x.RecipientUserId,x.IsRead,x.CreatedAtUtc});
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.RecipientUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
