using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence.Configurations;

public sealed class EmergencyCaseConfiguration : IEntityTypeConfiguration<EmergencyCase>
{
    public void Configure(EntityTypeBuilder<EmergencyCase> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.Status).IsRequired().HasMaxLength(24);
        b.Property(x=>x.ChiefComplaint).HasMaxLength(500);
        b.Property(x=>x.ReassessmentReason).HasMaxLength(1000);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.ReassessmentNurseUserId).OnDelete(DeleteBehavior.Restrict);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.ToTable(t=>t.HasCheckConstraint("CK_EmergencyStatus",
            "[Status] IN ('Waiting','UnderAssessment','Assigned','InTreatment','Admitted','Discharged','Cancelled')"));
        b.HasIndex(x=>x.PatientId).IsUnique()
            .HasFilter("[DeletedAt] IS NULL AND [Status] IN ('Waiting','UnderAssessment','Assigned','InTreatment')");
        b.HasIndex(x=>new{x.Status,x.ArrivalTimeUtc});
        b.HasOne<Patient>().WithMany().HasForeignKey(x=>x.PatientId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Department>().WithMany().HasForeignKey(x=>x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.AssignedDoctorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.AssignedNurseUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Department>().WithMany().HasForeignKey(x=>x.ReferredDepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasQueryFilter(x=>x.DeletedAt==null);
    }
}
public sealed class TriageAssessmentConfiguration : IEntityTypeConfiguration<TriageAssessment>
{
    public void Configure(EntityTypeBuilder<TriageAssessment> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.Notes).HasMaxLength(1000);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.ToTable(t=>t.HasCheckConstraint("CK_Triage_Priority","[Priority] BETWEEN 1 AND 5"));
        b.HasIndex(x=>new{x.EmergencyCaseId,x.AssessedAtUtc}).IsUnique();
        b.HasOne<EmergencyCase>().WithMany().HasForeignKey(x=>x.EmergencyCaseId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.AssessedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
public sealed class VitalSignsConfiguration : IEntityTypeConfiguration<VitalSigns>
{
    public void Configure(EntityTypeBuilder<VitalSigns> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.TemperatureC).HasPrecision(4,1);
        b.Property(x=>x.RowVersion).IsRowVersion();
        b.HasIndex(x=>x.TriageAssessmentId).IsUnique();
        b.HasOne<TriageAssessment>().WithOne().HasForeignKey<VitalSigns>(x=>x.TriageAssessmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
public sealed class EmergencyDoctorEventConfiguration : IEntityTypeConfiguration<EmergencyDoctorEvent>
{
    public void Configure(EntityTypeBuilder<EmergencyDoctorEvent> b)
    {
        b.HasKey(x=>x.Id);
        b.Property(x=>x.EventType).HasMaxLength(32).IsRequired();
        b.Property(x=>x.Summary).HasMaxLength(1000).IsRequired();
        b.HasIndex(x=>new{x.DoctorId,x.OccurredAtUtc});
        b.HasIndex(x=>new{x.EmergencyCaseId,x.OccurredAtUtc});
        b.HasOne<EmergencyCase>().WithMany().HasForeignKey(x=>x.EmergencyCaseId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Doctor>().WithMany().HasForeignKey(x=>x.DoctorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x=>x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<DoctorActivity>().WithMany().HasForeignKey(x=>x.DoctorActivityId).OnDelete(DeleteBehavior.Restrict);
    }
}
