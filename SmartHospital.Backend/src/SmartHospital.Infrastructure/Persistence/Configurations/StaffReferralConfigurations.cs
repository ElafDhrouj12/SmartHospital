using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence.Configurations;

public sealed class StaffReferralConfiguration : IEntityTypeConfiguration<StaffReferral>
{
    public void Configure(EntityTypeBuilder<StaffReferral> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.Property(x=>x.AssigneeRole).HasMaxLength(20).IsRequired();
        b.Property(x=>x.Reason).HasMaxLength(1000).IsRequired();
        b.Property(x=>x.Status).HasMaxLength(24).IsRequired();
        b.Property(x=>x.TreatmentNotes).HasMaxLength(2000);
        b.HasOne<Patient>().WithMany().HasForeignKey(x=>x.PatientId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.AssignedToUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.AssignedByUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x=>new{x.AssignedToUserId,x.Status,x.CreatedAt});
        b.HasQueryFilter(x=>x.DeletedAt==null);
    }
}
public sealed class NurseShiftConfiguration : IEntityTypeConfiguration<NurseShift>
{
    public void Configure(EntityTypeBuilder<NurseShift> b)
    {
        b.Property(x=>x.Notes).HasMaxLength(1000);
        b.HasKey(x=>x.Id);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.HasOne<Nurse>().WithMany().HasForeignKey(x=>x.NurseId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x=>new{x.NurseId,x.DayOfWeek});
        b.HasIndex(x=>new{x.DoctorId,x.DayOfWeek});
        b.ToTable(t=>t.HasCheckConstraint("CK_NurseShift_Valid",
            "[DayOfWeek] BETWEEN 0 AND 6 AND [StartTime]<[EndTime]"));
        b.HasQueryFilter(x=>x.DeletedAt==null);
    }
}
