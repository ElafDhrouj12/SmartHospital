using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CompleteEmergencyWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCase_AspNetUsers_CreatedByUserId",
                table: "EmergencyCase");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCase_Departments_DepartmentId",
                table: "EmergencyCase");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCase_Doctors_AssignedDoctorId",
                table: "EmergencyCase");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCase_Patients_PatientId",
                table: "EmergencyCase");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyDoctorEvent_EmergencyCase_EmergencyCaseId",
                table: "EmergencyDoctorEvent");

            migrationBuilder.DropForeignKey(
                name: "FK_TriageAssessment_EmergencyCase_EmergencyCaseId",
                table: "TriageAssessment");

            migrationBuilder.DropPrimaryKey(
                name: "PK_EmergencyCase",
                table: "EmergencyCase");

            migrationBuilder.RenameTable(
                name: "EmergencyCase",
                newName: "EmergencyCases");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCase_Status_ArrivalTimeUtc",
                table: "EmergencyCases",
                newName: "IX_EmergencyCases_Status_ArrivalTimeUtc");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCase_PatientId",
                table: "EmergencyCases",
                newName: "IX_EmergencyCases_PatientId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCase_DepartmentId",
                table: "EmergencyCases",
                newName: "IX_EmergencyCases_DepartmentId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCase_CreatedByUserId",
                table: "EmergencyCases",
                newName: "IX_EmergencyCases_CreatedByUserId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCase_AssignedDoctorId",
                table: "EmergencyCases",
                newName: "IX_EmergencyCases_AssignedDoctorId");

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedNurseUserId",
                table: "EmergencyCases",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReferredDepartmentId",
                table: "EmergencyCases",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddPrimaryKey(
                name: "PK_EmergencyCases",
                table: "EmergencyCases",
                column: "Id");

            migrationBuilder.CreateTable(
                name: "Admissions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EmergencyCaseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PatientId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DepartmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BedId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AdmittedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ExpectedDischargeUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DischargedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DischargedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    DischargeNotes = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Admissions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Admissions_AspNetUsers_DischargedByUserId",
                        column: x => x.DischargedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Admissions_Beds_BedId",
                        column: x => x.BedId,
                        principalTable: "Beds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Admissions_Departments_DepartmentId",
                        column: x => x.DepartmentId,
                        principalTable: "Departments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Admissions_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Admissions_EmergencyCases_EmergencyCaseId",
                        column: x => x.EmergencyCaseId,
                        principalTable: "EmergencyCases",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Admissions_Patients_PatientId",
                        column: x => x.PatientId,
                        principalTable: "Patients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCases_AssignedNurseUserId",
                table: "EmergencyCases",
                column: "AssignedNurseUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCases_ReferredDepartmentId",
                table: "EmergencyCases",
                column: "ReferredDepartmentId");

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_BedId",
                table: "Admissions",
                column: "BedId",
                unique: true,
                filter: "[DischargedAtUtc] IS NULL AND [DeletedAt] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_DepartmentId",
                table: "Admissions",
                column: "DepartmentId");

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_DischargedByUserId",
                table: "Admissions",
                column: "DischargedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_DoctorId",
                table: "Admissions",
                column: "DoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_EmergencyCaseId",
                table: "Admissions",
                column: "EmergencyCaseId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_PatientId",
                table: "Admissions",
                column: "PatientId",
                unique: true,
                filter: "[DischargedAtUtc] IS NULL AND [DeletedAt] IS NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_AssignedNurseUserId",
                table: "EmergencyCases",
                column: "AssignedNurseUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_CreatedByUserId",
                table: "EmergencyCases",
                column: "CreatedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_Departments_DepartmentId",
                table: "EmergencyCases",
                column: "DepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_Departments_ReferredDepartmentId",
                table: "EmergencyCases",
                column: "ReferredDepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_Doctors_AssignedDoctorId",
                table: "EmergencyCases",
                column: "AssignedDoctorId",
                principalTable: "Doctors",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_Patients_PatientId",
                table: "EmergencyCases",
                column: "PatientId",
                principalTable: "Patients",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyDoctorEvent_EmergencyCases_EmergencyCaseId",
                table: "EmergencyDoctorEvent",
                column: "EmergencyCaseId",
                principalTable: "EmergencyCases",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_TriageAssessment_EmergencyCases_EmergencyCaseId",
                table: "TriageAssessment",
                column: "EmergencyCaseId",
                principalTable: "EmergencyCases",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_AssignedNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_CreatedByUserId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_Departments_DepartmentId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_Departments_ReferredDepartmentId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_Doctors_AssignedDoctorId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_Patients_PatientId",
                table: "EmergencyCases");

            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyDoctorEvent_EmergencyCases_EmergencyCaseId",
                table: "EmergencyDoctorEvent");

            migrationBuilder.DropForeignKey(
                name: "FK_TriageAssessment_EmergencyCases_EmergencyCaseId",
                table: "TriageAssessment");

            migrationBuilder.DropTable(
                name: "Admissions");

            migrationBuilder.DropPrimaryKey(
                name: "PK_EmergencyCases",
                table: "EmergencyCases");

            migrationBuilder.DropIndex(
                name: "IX_EmergencyCases_AssignedNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropIndex(
                name: "IX_EmergencyCases_ReferredDepartmentId",
                table: "EmergencyCases");

            migrationBuilder.DropColumn(
                name: "AssignedNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropColumn(
                name: "ReferredDepartmentId",
                table: "EmergencyCases");

            migrationBuilder.RenameTable(
                name: "EmergencyCases",
                newName: "EmergencyCase");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCases_Status_ArrivalTimeUtc",
                table: "EmergencyCase",
                newName: "IX_EmergencyCase_Status_ArrivalTimeUtc");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCases_PatientId",
                table: "EmergencyCase",
                newName: "IX_EmergencyCase_PatientId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCases_DepartmentId",
                table: "EmergencyCase",
                newName: "IX_EmergencyCase_DepartmentId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCases_CreatedByUserId",
                table: "EmergencyCase",
                newName: "IX_EmergencyCase_CreatedByUserId");

            migrationBuilder.RenameIndex(
                name: "IX_EmergencyCases_AssignedDoctorId",
                table: "EmergencyCase",
                newName: "IX_EmergencyCase_AssignedDoctorId");

            migrationBuilder.AddPrimaryKey(
                name: "PK_EmergencyCase",
                table: "EmergencyCase",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCase_AspNetUsers_CreatedByUserId",
                table: "EmergencyCase",
                column: "CreatedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCase_Departments_DepartmentId",
                table: "EmergencyCase",
                column: "DepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCase_Doctors_AssignedDoctorId",
                table: "EmergencyCase",
                column: "AssignedDoctorId",
                principalTable: "Doctors",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCase_Patients_PatientId",
                table: "EmergencyCase",
                column: "PatientId",
                principalTable: "Patients",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyDoctorEvent_EmergencyCase_EmergencyCaseId",
                table: "EmergencyDoctorEvent",
                column: "EmergencyCaseId",
                principalTable: "EmergencyCase",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_TriageAssessment_EmergencyCase_EmergencyCaseId",
                table: "TriageAssessment",
                column: "EmergencyCaseId",
                principalTable: "EmergencyCase",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
