using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;
namespace SmartHospital.Infrastructure.Persistence.Configurations;
public sealed class AdmissionConfiguration:IEntityTypeConfiguration<Admission>
{
 public void Configure(EntityTypeBuilder<Admission> b)
 {
  b.HasKey(x=>x.Id);b.Property(x=>x.RowVersion).IsRowVersion();b.Property(x=>x.DischargeNotes).HasMaxLength(2000);
  b.HasIndex(x=>x.BedId).IsUnique().HasFilter("[DischargedAtUtc] IS NULL AND [DeletedAt] IS NULL");
  b.HasIndex(x=>x.PatientId).IsUnique().HasFilter("[DischargedAtUtc] IS NULL AND [DeletedAt] IS NULL");
  b.HasIndex(x=>x.EmergencyCaseId).IsUnique();
  b.HasOne<EmergencyCase>().WithMany().HasForeignKey(x=>x.EmergencyCaseId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Patient>().WithMany().HasForeignKey(x=>x.PatientId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Bed>().WithMany().HasForeignKey(x=>x.BedId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.DischargedByUserId).OnDelete(DeleteBehavior.Restrict);
  b.HasQueryFilter(x=>x.DeletedAt==null);
 }
}
