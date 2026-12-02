using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ClinicalReportSections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Section",
                table: "EmergencyReportImage",
                type: "nvarchar(24)",
                maxLength: 24,
                nullable: false,
                defaultValue: "CaseDescription");

            migrationBuilder.Sql("UPDATE [EmergencyReportImage] SET [Section] = 'TreatmentProgress' WHERE [ProgressId] IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_EmergencyReportImage_Section",
                table: "EmergencyReportImage",
                sql: "([ProgressId] IS NULL AND [Section] IN ('CaseDescription','Injuries')) OR ([ProgressId] IS NOT NULL AND [Section] = 'TreatmentProgress')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_EmergencyReportImage_Section",
                table: "EmergencyReportImage");

            migrationBuilder.DropColumn(
                name: "Section",
                table: "EmergencyReportImage");
        }
    }
}
