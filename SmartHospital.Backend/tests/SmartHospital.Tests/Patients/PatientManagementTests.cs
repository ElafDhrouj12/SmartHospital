using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Patients;
using SmartHospital.Application.Patients.Commands;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Common;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Tests.Patients;

public sealed class PatientManagementTests
{
    private static readonly byte[] Version = [1, 2, 3, 4, 5, 6, 7, 8];
    private const string Token = "AQIDBAUGBwg=";

    [Theory]
    [InlineData(StaffRoles.Doctor)]
    [InlineData(StaffRoles.Nurse)]
    [InlineData(StaffRoles.Receptionist)]
    public async Task Authorized_staff_can_register_a_patient(string role)
    {
        var repo = new StubRepo();
        var work = new StubWork();
        var actor = new Staff(role);
        var handler = new CreatePatientCommandHandler(repo, work, actor, new StubRead());
        var dto = await handler.Handle(NewPatient(), CancellationToken.None);
        Assert.Equal("Sample Patient", dto.FullName);
        Assert.False(dto.IsTemporary);
        Assert.Equal(actor.Id, dto.CreatedByUserId);
        Assert.Equal(1, work.Saves);
        Assert.Null(repo.Entity?.DeletedAt);
    }

    [Theory]
    [InlineData(StaffRoles.Admin)]
    public async Task Admin_cannot_register_patient(string role)
    {
        var repo = new StubRepo();
        var handler = new CreatePatientCommandHandler(repo, new StubWork(), new Staff(role), new StubRead());
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => handler.Handle(NewPatient(), CancellationToken.None));
        Assert.Null(repo.Entity);
    }

    [Fact]
    public async Task Duplicate_match_requires_explicit_confirmation()
    {
        var repo = new StubRepo();
        var read = new StubRead { Duplicates = [new PossibleDuplicateDto(Guid.NewGuid(), "Sample Patient", null, "555-1000", false)] };
        var handler = new CreatePatientCommandHandler(repo, new StubWork(), new Staff(StaffRoles.Doctor), read);
        var error = await Assert.ThrowsAsync<PatientPossibleDuplicateException>(
            () => handler.Handle(NewPatient(), CancellationToken.None));
        Assert.Single(error.Matches);
        Assert.Null(repo.Entity);

        var permitted = NewPatient() with { ConfirmPossibleDuplicate = true };
        await handler.Handle(permitted, CancellationToken.None);
        Assert.NotNull(repo.Entity);
    }

    [Fact]
    public async Task Nurse_can_register_an_unidentified_patient()
    {
        var repo = new StubRepo();
        var dto = await new CreateTemporaryPatientCommandHandler(repo, new StubWork(), new Staff(StaffRoles.Nurse))
            .Handle(new CreateTemporaryPatientCommand(), CancellationToken.None);
        Assert.True(dto.IsTemporary);
        Assert.StartsWith("Unidentified Patient ", dto.FullName);
        Assert.Null(dto.DateOfBirth);
        Assert.Null(dto.Phone);
    }

    [Fact]
    public async Task Doctor_cannot_start_unidentified_emergency_registration()
    {
        var repo = new StubRepo();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new CreateTemporaryPatientCommandHandler(repo, new StubWork(), new Staff(StaffRoles.Doctor))
                .Handle(new CreateTemporaryPatientCommand(), CancellationToken.None));
    }

    [Theory]
    [InlineData(StaffRoles.Doctor)]
    [InlineData(StaffRoles.Nurse)]
    public async Task Doctor_and_nurse_can_correct_details_and_complete_temporary_registration(string role)
    {
        var repo = new StubRepo { Entity = ExistingPatient(isTemporary: true) };
        var work = new StubWork();
        var handler = new UpdatePatientCommandHandler(repo, work, new Staff(role), new StubRead());
        var dto = await handler.Handle(UpdatePatient(repo.Entity.Id, true), CancellationToken.None);
        Assert.False(dto.IsTemporary);
        Assert.Equal("Identified Patient", repo.Entity.FullName);
        Assert.NotNull(repo.Entity.UpdatedByUserId);
        Assert.Equal(1, work.Saves);
    }

    [Fact]
    public async Task Admin_can_correct_active_patient_without_registering_a_new_one()
    {
        var repo = new StubRepo { Entity = ExistingPatient() };
        var work = new StubWork();
        var actor = new Staff(StaffRoles.Admin);
        var result = await new UpdatePatientCommandHandler(repo, work, actor, new StubRead())
            .Handle(UpdatePatient(repo.Entity.Id, false), CancellationToken.None);
        Assert.Equal("Identified Patient", result.FullName);
        Assert.Equal(actor.Id, repo.Entity.UpdatedByUserId);
        Assert.Equal(1, work.Saves);
    }

    [Theory]
    [InlineData(StaffRoles.Receptionist)]
    public async Task Read_only_roles_cannot_edit_patient(string role)
    {
        var repo = new StubRepo { Entity = ExistingPatient() };
        var work = new StubWork();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new UpdatePatientCommandHandler(repo, work, new Staff(role), new StubRead())
                .Handle(UpdatePatient(repo.Entity.Id, false), CancellationToken.None));
        Assert.Equal(0, work.Saves);
    }

    [Fact]
    public async Task Row_version_conflict_prevents_overwriting_patient_changes()
    {
        var repo = new StubRepo { Entity = ExistingPatient() };
        var work = new StubWork();
        var command = UpdatePatient(repo.Entity.Id, false) with { RowVersion = "AAAAAAAAAAA=" };
        await Assert.ThrowsAsync<PatientEditConflictException>(() =>
            new UpdatePatientCommandHandler(repo, work, new Staff(StaffRoles.Nurse), new StubRead())
                .Handle(command, CancellationToken.None));
        Assert.Equal(0, work.Saves);
    }

    [Fact]
    public async Task Only_admin_can_soft_archive_patient_without_deleting_history()
    {
        var repo = new StubRepo { Entity = ExistingPatient() };
        var work = new StubWork();
        var actor = new Staff(StaffRoles.Admin);
        var command = new ArchivePatientCommand(repo.Entity.Id, Token);
        await new ArchivePatientHandler(repo, work, actor, new StubArchiveWrite())
            .Handle(command, CancellationToken.None);

        Assert.NotNull(repo.Entity.DeletedAt);
        Assert.Equal(actor.Id, repo.Entity.ArchivedByUserId);
        Assert.Equal(actor.Id, repo.Entity.UpdatedByUserId);
        Assert.Equal(1, work.Saves);
        Assert.False(repo.WasRemoved);
    }

    [Theory]
    [InlineData(StaffRoles.Doctor)]
    [InlineData(StaffRoles.Nurse)]
    [InlineData(StaffRoles.Receptionist)]
    public async Task Non_admin_staff_cannot_archive_patient(string role)
    {
        var repo = new StubRepo { Entity = ExistingPatient() };
        var work = new StubWork();
        var command = new ArchivePatientCommand(repo.Entity.Id, Token);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new ArchivePatientHandler(repo, work, new Staff(role), new StubArchiveWrite())
                .Handle(command, CancellationToken.None));
        Assert.Null(repo.Entity.DeletedAt);
        Assert.Equal(0, work.Saves);
    }

    [Fact]
    public async Task Required_name_and_future_birth_date_fail_validation()
    {
        Assert.False((await new CreatePatientValidator().ValidateAsync(
            NewPatient() with { FullName = "" })).IsValid);
        Assert.False((await new CreatePatientValidator().ValidateAsync(
            NewPatient() with { DateOfBirth = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)) })).IsValid);
        Assert.False((await new UpdatePatientValidator().ValidateAsync(
            UpdatePatient(Guid.NewGuid(), false) with { RowVersion = "bad!" })).IsValid);
    }

    private static CreatePatientCommand NewPatient() =>
        new("Sample Patient", null, null, "555-1000", null, null, null);
    private static UpdatePatientCommand UpdatePatient(Guid id, bool complete) =>
        new(id, "Identified Patient", null, null, "555-2000", null, null, null, Token, complete);
    private static Patient ExistingPatient(bool isTemporary = false) =>
        new()
        {
            FullName = isTemporary ? "Unidentified Patient 1234" : "Sample Patient",
            CreatedByUserId = Guid.NewGuid(),
            RowVersion = (byte[]) Version.Clone(),
            IsTemporary = isTemporary
        };

    [Fact]
    public async Task Admin_can_edit_archived_patient_without_restoring()
    {
        var patient = ExistingPatient();
        patient.DeletedAt = DateTime.UtcNow.AddDays(-2);
        var archive = new StubArchiveWrite { ArchivedPatient = patient };
        var work = new StubWork();
        var actor = new Staff(StaffRoles.Admin);
        var command = new UpdateArchivedPatientCommand(patient.Id, "Corrected Archive", null,
            null, null, "Demo address", null, null, Token);
        var dto = await new UpdateArchivedPatientHandler(archive, work, actor)
            .Handle(command, CancellationToken.None);
        Assert.Equal("Corrected Archive", dto.FullName);
        Assert.True(dto.IsArchived);
        Assert.NotNull(patient.DeletedAt);
        Assert.Equal("ArchiveEdited", Assert.Single(archive.Events).Action);
        Assert.Equal(1, work.Saves);
    }

    [Fact]
    public async Task Admin_can_restore_and_audit_archived_patient()
    {
        var patient = ExistingPatient();
        patient.DeletedAt = DateTime.UtcNow.AddDays(-2);
        var archive = new StubArchiveWrite { ArchivedPatient = patient };
        var work = new StubWork();
        var dto = await new RestoreArchivedPatientHandler(archive, new StubRead(),
            work, new Staff(StaffRoles.Admin))
            .Handle(new RestoreArchivedPatientCommand(patient.Id, Token), CancellationToken.None);
        Assert.False(dto.IsArchived);
        Assert.Null(patient.DeletedAt);
        Assert.Equal("Restored", Assert.Single(archive.Events).Action);
        Assert.Equal(1, work.Saves);
    }

    [Theory]
    [InlineData(StaffRoles.Doctor)]
    [InlineData(StaffRoles.Nurse)]
    [InlineData(StaffRoles.Receptionist)]
    public async Task Non_admin_cannot_edit_or_restore_archive(string role)
    {
        var patient = ExistingPatient();
        patient.DeletedAt = DateTime.UtcNow.AddDays(-1);
        var archive = new StubArchiveWrite { ArchivedPatient = patient };
        var work = new StubWork();
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new UpdateArchivedPatientHandler(archive, work, new Staff(role))
                .Handle(new UpdateArchivedPatientCommand(patient.Id, "Name", null,
                    null, null, null, null, null, Token), CancellationToken.None));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new RestoreArchivedPatientHandler(archive, new StubRead(), work, new Staff(role))
                .Handle(new RestoreArchivedPatientCommand(patient.Id, Token), CancellationToken.None));
        Assert.NotNull(patient.DeletedAt);
        Assert.Equal(0, work.Saves);
    }

    [Fact]
    public async Task Restore_duplicate_requires_review_and_can_be_confirmed()
    {
        var patient = ExistingPatient();
        patient.DeletedAt = DateTime.UtcNow.AddDays(-1);
        var archive = new StubArchiveWrite { ArchivedPatient = patient };
        var read = new StubRead { Duplicates = [
            new PossibleDuplicateDto(Guid.NewGuid(), "Similar", patient.DateOfBirth, "555-2345", false)
        ] };
        var handler = new RestoreArchivedPatientHandler(archive, read, new StubWork(), new Staff(StaffRoles.Admin));
        var command = new RestoreArchivedPatientCommand(patient.Id, Token);
        await Assert.ThrowsAsync<PatientPossibleDuplicateException>(() =>
            handler.Handle(command, CancellationToken.None));
        Assert.NotNull(patient.DeletedAt);
        var restored = await handler.Handle(command with { ConfirmPossibleDuplicate = true },
            CancellationToken.None);
        Assert.False(restored.IsArchived);
    }

    [Fact]
    public async Task Archived_edit_and_restore_refuse_stale_row_versions()
    {
        var patient = ExistingPatient();
        patient.DeletedAt = DateTime.UtcNow.AddDays(-1);
        var archive = new StubArchiveWrite { ArchivedPatient = patient };
        var work = new StubWork();
        var invalidVersion = "AAAAAAAAAAA=";
        await Assert.ThrowsAsync<PatientEditConflictException>(() =>
            new UpdateArchivedPatientHandler(archive, work, new Staff(StaffRoles.Admin))
                .Handle(new UpdateArchivedPatientCommand(patient.Id, "Name", null,
                    null, null, null, null, null, invalidVersion), CancellationToken.None));
        await Assert.ThrowsAsync<PatientEditConflictException>(() =>
            new RestoreArchivedPatientHandler(archive, new StubRead(), work, new Staff(StaffRoles.Admin))
                .Handle(new RestoreArchivedPatientCommand(patient.Id, invalidVersion), CancellationToken.None));
        Assert.Equal(0, work.Saves);
    }

    private sealed class StubArchiveWrite : IPatientArchiveWriteService
    {
        public Patient? ArchivedPatient { get; set; }
        public List<(Guid PatientId, Guid ActorId, string Action)> Events { get; } = [];
        public Task<Patient?> GetArchivedForUpdateAsync(Guid patientId, CancellationToken cancellationToken)
            => Task.FromResult(ArchivedPatient?.Id == patientId && ArchivedPatient.DeletedAt != null
                ? ArchivedPatient : null);
        public Task RecordEventAsync(Guid patientId, Guid actorId, string action, CancellationToken cancellationToken)
        {
            Events.Add((patientId, actorId, action));
            return Task.CompletedTask;
        }
    }
    private sealed class Staff(string role) : ICurrentUser
    {
        public Guid? Id { get; } = Guid.NewGuid();
        public bool IsInRole(string name) => name == role;
    }
    private sealed class StubRepo : IRepository<Patient>
    {
        public Patient? Entity { get; set; }
        public bool WasRemoved { get; private set; }
        public Task<Patient?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Entity?.Id == id ? Entity : null);
        public Task AddAsync(Patient entity, CancellationToken cancellationToken = default)
        {
            Entity = entity;
            return Task.CompletedTask;
        }
        public void Remove(Patient entity) { WasRemoved = true; }
    }
    private sealed class StubWork : IUnitOfWork
    {
        public int Saves { get; private set; }
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            Saves++;
            return Task.FromResult(1);
        }
        public Task<IUnitOfWorkTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
    }
    private sealed class StubRead : IPatientReadService
    {
        public IReadOnlyList<PossibleDuplicateDto> Duplicates { get; set; } = [];
        public Task<PatientDto?> GetByIdAsync(Guid id, bool includeArchived, CancellationToken cancellationToken)
            => Task.FromResult<PatientDto?>(null);
        public Task<PagedPatients> SearchAsync(string? search, int page, int pageSize,
            bool archived, CancellationToken cancellationToken)
            => Task.FromResult(new PagedPatients([], 0, page, pageSize));
        public Task<IReadOnlyList<PossibleDuplicateDto>> FindPossibleDuplicatesAsync(
            string? fullName, DateOnly? dateOfBirth, string? phone,
            Guid? excludePatientId, CancellationToken cancellationToken)
            => Task.FromResult(Duplicates);
    }
}