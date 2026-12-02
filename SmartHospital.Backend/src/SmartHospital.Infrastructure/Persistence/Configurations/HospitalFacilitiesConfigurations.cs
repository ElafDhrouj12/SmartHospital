using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartHospital.Domain.Entities;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.Infrastructure.Persistence.Configurations;

public sealed class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> b)
    {
        b.ToTable("Rooms");
        b.HasKey(x => x.Id);
        b.Property(x => x.Name).IsRequired().HasMaxLength(70);
        b.Property(x => x.Capacity).IsRequired();
        b.ToTable(t => t.HasCheckConstraint("CK_Room_Capacity", "[Capacity] BETWEEN 1 AND 30"));
        b.Property(x => x.RowVersion).IsRowVersion();
        b.HasIndex(x => new { x.DepartmentId, x.Name }).IsUnique().HasFilter("[DeletedAt] IS NULL");
        b.HasOne<Department>().WithMany().HasForeignKey(x => x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasQueryFilter(x => x.DeletedAt == null);
    }
}

public sealed class BedConfiguration : IEntityTypeConfiguration<Bed>
{
    public void Configure(EntityTypeBuilder<Bed> b)
    {
        b.ToTable("Beds");
        b.HasKey(x => x.Id);
        b.Property(x => x.Label).IsRequired().HasMaxLength(50);
        b.Property(x => x.Status).IsRequired().HasMaxLength(20);
        b.ToTable(t => t.HasCheckConstraint("CK_Bed_Status",
            "[Status] IN ('Available','Maintenance','Occupied')"));
        b.Property(x => x.RowVersion).IsRowVersion();
        b.HasIndex(x => new { x.RoomId, x.Label }).IsUnique().HasFilter("[DeletedAt] IS NULL");
        b.HasOne<Room>().WithMany().HasForeignKey(x => x.RoomId).OnDelete(DeleteBehavior.Restrict);
        b.HasQueryFilter(x => x.DeletedAt == null);
    }
}

public sealed class DoctorActivityConfiguration : IEntityTypeConfiguration<DoctorActivity>
{
    public void Configure(EntityTypeBuilder<DoctorActivity> b)
    {
        b.ToTable("DoctorActivities");
        b.HasKey(x => x.Id);
        b.Property(x => x.ActivityType).IsRequired().HasMaxLength(40);
        b.Property(x => x.Title).IsRequired().HasMaxLength(180);
        b.Property(x => x.Notes).HasMaxLength(2000);
        b.HasIndex(x => new { x.DoctorId, x.PerformedAt });
        b.HasIndex(x => x.PatientId);
        b.HasOne<Doctor>().WithMany().HasForeignKey(x => x.DoctorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Patient>().WithMany().HasForeignKey(x => x.PatientId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<HospitalUser>().WithMany().HasForeignKey(x => x.RecordedByUserId).OnDelete(DeleteBehavior.Restrict);
        b.HasQueryFilter(x => x.DeletedAt == null);
    }
}
