using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;
namespace SmartHospital.Infrastructure.Persistence.Configurations;
public sealed class EmployeeShiftConfiguration : IEntityTypeConfiguration<EmployeeShift>
{
 public void Configure(EntityTypeBuilder<EmployeeShift> b)
 {
        b.Property(x=>x.Notes).HasMaxLength(1000);
  b.HasKey(x=>x.Id);
  b.Property(x=>x.RowVersion).IsRowVersion();
  b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.UserId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
  b.HasIndex(x=>new{x.UserId,x.DayOfWeek});
  b.HasQueryFilter(x=>x.DeletedAt==null);
  b.ToTable(t=>t.HasCheckConstraint("CK_EmployeeShift_Valid","[DayOfWeek] BETWEEN 0 AND 6 AND [StartTime]<[EndTime]"));
 }
}