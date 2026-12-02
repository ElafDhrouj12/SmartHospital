using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EmergencyClinicalReports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ReassessmentNurseUserId",
                table: "EmergencyCases",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReassessmentReason",
                table: "EmergencyCases",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReassessmentRequestedAtUtc",
                table: "EmergencyCases",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "EmergencyClinicalReport",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EmergencyCaseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    InjuryLocations = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    RequiresAdmission = table.Column<bool>(type: "bit", nullable: false),
                    AllocationNurseUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ExpectedDischargeUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyClinicalReport", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmergencyClinicalReport_AspNetUsers_AllocationNurseUserId",
                        column: x => x.AllocationNurseUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyClinicalReport_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyClinicalReport_EmergencyCases_EmergencyCaseId",
                        column: x => x.EmergencyCaseId,
                        principalTable: "EmergencyCases",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EmergencyProgress",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ReportId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyProgress", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmergencyProgress_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyProgress_EmergencyClinicalReport_ReportId",
                        column: x => x.ReportId,
                        principalTable: "EmergencyClinicalReport",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "EmergencyReportImage",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ReportId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProgressId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    UploadedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FileName = table.Column<string>(type: "nvarchar(180)", maxLength: 180, nullable: false),
                    ContentType = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Content = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyReportImage", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EmergencyReportImage_AspNetUsers_UploadedByUserId",
                        column: x => x.UploadedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyReportImage_EmergencyClinicalReport_ReportId",
                        column: x => x.ReportId,
                        principalTable: "EmergencyClinicalReport",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyReportImage_EmergencyProgress_ProgressId",
                        column: x => x.ProgressId,
                        principalTable: "EmergencyProgress",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyCases_ReassessmentNurseUserId",
                table: "EmergencyCases",
                column: "ReassessmentNurseUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyClinicalReport_AllocationNurseUserId",
                table: "EmergencyClinicalReport",
                column: "AllocationNurseUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyClinicalReport_DoctorId",
                table: "EmergencyClinicalReport",
                column: "DoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyClinicalReport_EmergencyCaseId",
                table: "EmergencyClinicalReport",
                column: "EmergencyCaseId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyProgress_DoctorId",
                table: "EmergencyProgress",
                column: "DoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyProgress_ReportId_CreatedAt",
                table: "EmergencyProgress",
                columns: new[] { "ReportId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyReportImage_ProgressId",
                table: "EmergencyReportImage",
                column: "ProgressId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyReportImage_ReportId",
                table: "EmergencyReportImage",
                column: "ReportId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyReportImage_UploadedByUserId",
                table: "EmergencyReportImage",
                column: "UploadedByUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_ReassessmentNurseUserId",
                table: "EmergencyCases",
                column: "ReassessmentNurseUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmergencyCases_AspNetUsers_ReassessmentNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropTable(
                name: "EmergencyReportImage");

            migrationBuilder.DropTable(
                name: "EmergencyProgress");

            migrationBuilder.DropTable(
                name: "EmergencyClinicalReport");

            migrationBuilder.DropIndex(
                name: "IX_EmergencyCases_ReassessmentNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropColumn(
                name: "ReassessmentNurseUserId",
                table: "EmergencyCases");

            migrationBuilder.DropColumn(
                name: "ReassessmentReason",
                table: "EmergencyCases");

            migrationBuilder.DropColumn(
                name: "ReassessmentRequestedAtUtc",
                table: "EmergencyCases");
        }
    }
}
