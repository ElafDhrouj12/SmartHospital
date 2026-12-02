using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence.Configurations;

public sealed class PatientArchiveEventConfiguration : IEntityTypeConfiguration<PatientArchiveEvent>
{
    public void Configure(EntityTypeBuilder<PatientArchiveEvent> builder)
    {
        builder.ToTable("PatientArchiveEvents");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Action).HasMaxLength(25).IsRequired();
        builder.HasIndex(x => new { x.PatientId, x.OccurredAt });
        builder.HasOne<Patient>().WithMany().HasForeignKey(x => x.PatientId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<HospitalUser>().WithMany().HasForeignKey(x => x.PerformedByUserId)
            .OnDelete(DeleteBehavior.NoAction);
    }
}
