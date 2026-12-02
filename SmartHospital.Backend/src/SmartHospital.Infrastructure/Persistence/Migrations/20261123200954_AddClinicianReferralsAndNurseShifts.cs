using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddClinicianReferralsAndNurseShifts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "EmergencyCase",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PatientId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DepartmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssignedDoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    ChiefComplaint = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    ArrivalTimeUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyCase", x => x.Id);
                    table.CheckConstraint("CK_EmergencyStatus", "[Status] IN ('Waiting','UnderAssessment','Assigned','InTreatment','Admitted','Discharged','Cancelled')");
                    table.ForeignKey(
                        name: "FK_EmergencyCase_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyCase_Departments_DepartmentId",
                        column: x => x.DepartmentId,
                        principalTable: "Departments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyCase_Doctors_AssignedDoctorId",
                        column: x => x.AssignedDoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyCase_Patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "Patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "NurseShifts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    NurseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DayOfWeek = table.Column<int>(type: "int", nullable: false),
                    StartTime = table.Column<TimeOnly>(type: "time", nullable: false),
                    EndTime = table.Column<TimeOnly>(type: "time", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NurseShifts", x => x.Id);
                    table.CheckConstraint("CK_NurseShift_Valid", "[DayOfWeek] BETWEEN 0 AND 6 AND [StartTime]<[EndTime]");
                    table.ForeignKey(
                        name: "FK_NurseShifts_Nurses_NurseId",
                        column: x => x.NurseId,
                        principalTable: "Nurses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "StaffReferrals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PatientId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssignedToUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssignedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssigneeRole = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    Status = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    TreatmentNotes = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    CompletedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StaffReferrals", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StaffReferrals_AspNetUsers_AssignedByUserId",
                        column: x => x.AssignedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StaffReferrals_AspNetUsers_AssignedToUserId",
                        column: x => x.AssignedToUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StaffReferrals_Patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "Patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EmergencyDoctorEvent",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EmergencyCaseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EventType = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Summary = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    OccurredAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DoctorActivityId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyDoctorEvent", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmergencyDoctorEvent_AspNetUsers_ActorUserId",
                        column: x => x.ActorUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyDoctorEvent_DoctorActivities_DoctorActivityId",
                        column: x => x.DoctorActivityId,
                        principalTable: "DoctorActivities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyDoctorEvent_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyDoctorEvent_EmergencyCase_EmergencyCaseId",
                        column: x => x.EmergencyCaseId,
                        principalTable: "EmergencyCase",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "TriageAssessment",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EmergencyCaseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssessedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AssessedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Priority = table.Column<int>(type: "int", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TriageAssessment", x => x.Id);
                    table.CheckConstraint("CK_Triage_Priority", "[Priority] BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "FK_TriageAssessment_AspNetUsers_AssessedByUserId",
                        column: x => x.AssessedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_TriageAssessment_EmergencyCase_EmergencyCaseId",
                        column: x => x.EmergencyCaseId,
                        principalTable: "EmergencyCase",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "VitalSigns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TriageAssessmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Pulse = table.Column<int>(type: "int", nullable: true),
                    SystolicBp = table.Column<int>(type: "int", nullable: true),
                    DiastolicBp = table.Column<int>(type: "int", nullable: true),
                    RespiratoryRate = table.Column<int>(type: "int", nullable: true),
                    TemperatureC = table.Column<decimal>(type: "decimal(4,1)", precision: 4, scale: 1, nullable: true),
                    OxygenPercent = table.Column<int>(type: "int", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VitalSigns", x => x.Id);
                    table.ForeignKey(
                        name: "FK_VitalSigns_TriageAssessment_TriageAssessmentId",
                        column: x => x.TriageAssessmentId,
                        principalTable: "TriageAssessment",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCase_AssignedDoctorId",
                table: "EmergencyCase",
                column: "AssignedDoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCase_CreatedByUserId",
                table: "EmergencyCase",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCase_DepartmentId",
                table: "EmergencyCase",
                column: "DepartmentId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCase_PatientId",
                table: "EmergencyCase",
                column: "PatientId",
                unique: true,
                filter: "[DeletedAt] IS NULL AND [Status] IN ('Waiting','UnderAssessment','Assigned','InTreatment')");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCase_Status_ArrivalTimeUtc",
                table: "EmergencyCase",
                columns: new[] { "Status", "ArrivalTimeUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyDoctorEvent_ActorUserId",
                table: "EmergencyDoctorEvent",
                column: "ActorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyDoctorEvent_DoctorActivityId",
                table: "EmergencyDoctorEvent",
                column: "DoctorActivityId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyDoctorEvent_DoctorId_OccurredAtUtc",
                table: "EmergencyDoctorEvent",
                columns: new[] { "DoctorId", "OccurredAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyDoctorEvent_EmergencyCaseId_OccurredAtUtc",
                table: "EmergencyDoctorEvent",
                columns: new[] { "EmergencyCaseId", "OccurredAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_NurseShifts_NurseId_DayOfWeek",
                table: "NurseShifts",
                columns: new[] { "NurseId", "DayOfWeek" });

            migrationBuilder.CreateIndex(
                name: "IX_StaffReferrals_AssignedByUserId",
                table: "StaffReferrals",
                column: "AssignedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_StaffReferrals_AssignedToUserId_Status_CreatedAt",
                table: "StaffReferrals",
                columns: new[] { "AssignedToUserId", "Status", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_StaffReferrals_PatientId",
                table: "StaffReferrals",
                column: "PatientId");

            migrationBuilder.CreateIndex(
                name: "IX_TriageAssessment_AssessedByUserId",
                table: "TriageAssessment",
                column: "AssessedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_TriageAssessment_EmergencyCaseId_AssessedAtUtc",
                table: "TriageAssessment",
                columns: new[] { "EmergencyCaseId", "AssessedAtUtc" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_VitalSigns_TriageAssessmentId",
                table: "VitalSigns",
                column: "TriageAssessmentId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EmergencyDoctorEvent");

            migrationBuilder.DropTable(
                name: "NurseShifts");

            migrationBuilder.DropTable(
                name: "StaffReferrals");

            migrationBuilder.DropTable(
                name: "VitalSigns");

            migrationBuilder.DropTable(
                name: "TriageAssessment");

            migrationBuilder.DropTable(
                name: "EmergencyCase");
        }
    }
}
