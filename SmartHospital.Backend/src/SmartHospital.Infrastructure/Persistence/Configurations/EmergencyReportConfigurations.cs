using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;
namespace SmartHospital.Infrastructure.Persistence.Configurations;
public sealed class EmergencyReportConfiguration:IEntityTypeConfiguration<EmergencyClinicalReport>
{
 public void Configure(EntityTypeBuilder<EmergencyClinicalReport> b)
 {
  b.HasKey(x=>x.Id);b.HasIndex(x=>x.EmergencyCaseId).IsUnique();b.Property(x=>x.Description).HasMaxLength(4000).IsRequired();b.Property(x=>x.InjuryLocations).HasMaxLength(2000).IsRequired();b.Property(x=>x.RowVersion).IsRowVersion();
  b.HasOne<EmergencyCase>().WithMany().HasForeignKey(x=>x.EmergencyCaseId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.AllocationNurseUserId).OnDelete(DeleteBehavior.Restrict);
  b.HasQueryFilter(x=>x.DeletedAt==null);
 }
}
public sealed class EmergencyProgressConfiguration:IEntityTypeConfiguration<EmergencyProgress>
{
 public void Configure(EntityTypeBuilder<EmergencyProgress> b)
 {
  b.HasKey(x=>x.Id);b.Property(x=>x.Notes).HasMaxLength(4000).IsRequired();b.HasIndex(x=>new{x.ReportId,x.CreatedAt});
  b.HasOne<EmergencyClinicalReport>().WithMany().HasForeignKey(x=>x.ReportId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);b.HasQueryFilter(x=>x.DeletedAt==null);
 }
}
public sealed class EmergencyReportImageConfiguration:IEntityTypeConfiguration<EmergencyReportImage>
{
 public void Configure(EntityTypeBuilder<EmergencyReportImage> b)
 {
  b.HasKey(x=>x.Id);b.Property(x=>x.Section).HasMaxLength(24).IsRequired().HasDefaultValue("CaseDescription");b.ToTable(t=>t.HasCheckConstraint("CK_EmergencyReportImage_Section","([ProgressId] IS NULL AND [Section] IN ('CaseDescription','Injuries')) OR ([ProgressId] IS NOT NULL AND [Section] = 'TreatmentProgress')"));b.Property(x=>x.FileName).HasMaxLength(180);b.Property(x=>x.ContentType).HasMaxLength(40);b.Property(x=>x.Content).HasColumnType("varbinary(max)");b.HasIndex(x=>x.ReportId);b.ToTable(t=>t.HasCheckConstraint("CK_EmergencyReportImage_ConditionNumber","[ConditionNumber] IS NULL OR ([ConditionNumber] BETWEEN 1 AND 15 AND [Section] = 'CaseDescription' AND [ProgressId] IS NULL)"));
  b.HasOne<EmergencyClinicalReport>().WithMany().HasForeignKey(x=>x.ReportId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<EmergencyProgress>().WithMany().HasForeignKey(x=>x.ProgressId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.UploadedByUserId).OnDelete(DeleteBehavior.Restrict);b.HasQueryFilter(x=>x.DeletedAt==null);
 }
}

public sealed class EmergencyConditionSectionConfiguration:IEntityTypeConfiguration<EmergencyConditionSection>
{
 public void Configure(EntityTypeBuilder<EmergencyConditionSection> b)
 {
  b.HasKey(x=>x.Id);b.HasIndex(x=>new{x.ReportId,x.Number}).IsUnique();
  b.ToTable(t=>t.HasCheckConstraint("CK_EmergencyConditionSection_Number","[Number] BETWEEN 2 AND 15"));
  b.Property(x=>x.Description).HasMaxLength(4000).IsRequired();
  b.HasOne<EmergencyClinicalReport>().WithMany().HasForeignKey(x=>x.ReportId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
  b.HasQueryFilter(x=>x.DeletedAt==null);
 }
}