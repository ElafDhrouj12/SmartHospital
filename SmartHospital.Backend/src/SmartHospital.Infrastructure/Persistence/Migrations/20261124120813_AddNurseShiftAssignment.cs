using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNurseShiftAssignment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DepartmentId",
                table: "NurseShifts",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DoctorId",
                table: "NurseShifts",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_NurseShifts_DepartmentId",
                table: "NurseShifts",
                column: "DepartmentId");

            migrationBuilder.CreateIndex(
                name: "IX_NurseShifts_DoctorId_DayOfWeek",
                table: "NurseShifts",
                columns: new[] { "DoctorId", "DayOfWeek" });

            migrationBuilder.AddForeignKey(
                name: "FK_NurseShifts_Departments_DepartmentId",
                table: "NurseShifts",
                column: "DepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_NurseShifts_Doctors_DoctorId",
                table: "NurseShifts",
                column: "DoctorId",
                principalTable: "Doctors",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_NurseShifts_Departments_DepartmentId",
                table: "NurseShifts");

            migrationBuilder.DropForeignKey(
                name: "FK_NurseShifts_Doctors_DoctorId",
                table: "NurseShifts");

            migrationBuilder.DropIndex(
                name: "IX_NurseShifts_DepartmentId",
                table: "NurseShifts");

            migrationBuilder.DropIndex(
                name: "IX_NurseShifts_DoctorId_DayOfWeek",
                table: "NurseShifts");

            migrationBuilder.DropColumn(
                name: "DepartmentId",
                table: "NurseShifts");

            migrationBuilder.DropColumn(
                name: "DoctorId",
                table: "NurseShifts");
        }
    }
}
