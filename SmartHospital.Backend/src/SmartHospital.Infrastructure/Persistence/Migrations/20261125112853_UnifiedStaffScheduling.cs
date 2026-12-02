using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UnifiedStaffScheduling : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Existing active accounts that never had a profile. Preserve archived records and do not assign departments.
            migrationBuilder.Sql("""
INSERT INTO dbo.Doctors (Id,UserId,Specialty,IsActive,CreatedAt)
SELECT NEWID(),u.Id,N'Not specified (legacy)',1,SYSUTCDATETIME()
FROM dbo.AspNetUsers u JOIN dbo.AspNetUserRoles ur ON ur.UserId=u.Id JOIN dbo.AspNetRoles r ON r.Id=ur.RoleId
WHERE r.Name='Doctor' AND u.IsActive=1 AND NOT EXISTS(SELECT 1 FROM dbo.Doctors p WHERE p.UserId=u.Id);
INSERT INTO dbo.Nurses (Id,UserId,DepartmentId,IsActive,CreatedAt)
SELECT NEWID(),u.Id,NULL,1,SYSUTCDATETIME()
FROM dbo.AspNetUsers u JOIN dbo.AspNetUserRoles ur ON ur.UserId=u.Id JOIN dbo.AspNetRoles r ON r.Id=ur.RoleId
WHERE r.Name='Nurse' AND u.IsActive=1 AND NOT EXISTS(SELECT 1 FROM dbo.Nurses p WHERE p.UserId=u.Id);
""");

            migrationBuilder.AddColumn<Guid>(
                name: "DepartmentId",
                table: "EmployeeShifts",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_EmployeeShifts_DepartmentId",
                table: "EmployeeShifts",
                column: "DepartmentId");

            migrationBuilder.AddForeignKey(
                name: "FK_EmployeeShifts_Departments_DepartmentId",
                table: "EmployeeShifts",
                column: "DepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EmployeeShifts_Departments_DepartmentId",
                table: "EmployeeShifts");

            migrationBuilder.DropIndex(
                name: "IX_EmployeeShifts_DepartmentId",
                table: "EmployeeShifts");

            migrationBuilder.DropColumn(
                name: "DepartmentId",
                table: "EmployeeShifts");
        }
    }
}
