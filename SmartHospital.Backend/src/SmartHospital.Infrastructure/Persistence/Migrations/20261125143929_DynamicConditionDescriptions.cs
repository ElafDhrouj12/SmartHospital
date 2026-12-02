using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DynamicConditionDescriptions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ConditionNumber",
                table: "EmergencyReportImage",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "EmergencyConditionSection",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ReportId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DoctorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Number = table.Column<int>(type: "int", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EmergencyConditionSection", x => x.Id);
                    table.CheckConstraint("CK_EmergencyConditionSection_Number", "[Number] BETWEEN 2 AND 15");
                    table.ForeignKey(
                        name: "FK_EmergencyConditionSection_Doctors_DoctorId",
                        column: x => x.DoctorId,
                        principalTable: "Doctors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_EmergencyConditionSection_EmergencyClinicalReport_ReportId",
                        column: x => x.ReportId,
                        principalTable: "EmergencyClinicalReport",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "CK_EmergencyReportImage_ConditionNumber",
                table: "EmergencyReportImage",
                sql: "[ConditionNumber] IS NULL OR ([ConditionNumber] BETWEEN 1 AND 15 AND [Section] = 'CaseDescription' AND [ProgressId] IS NULL)");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyConditionSection_DoctorId",
                table: "EmergencyConditionSection",
                column: "DoctorId");

            migrationBuilder.CreateIndex(
                name: "IX_EmergencyConditionSection_ReportId_Number",
                table: "EmergencyConditionSection",
                columns: new[] { "ReportId", "Number" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EmergencyConditionSection");

            migrationBuilder.DropCheckConstraint(
                name: "CK_EmergencyReportImage_ConditionNumber",
                table: "EmergencyReportImage");

            migrationBuilder.DropColumn(
                name: "ConditionNumber",
                table: "EmergencyReportImage");
        }
    }
}
