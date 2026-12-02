using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDoctorShiftDepartment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DepartmentId",
                table: "DoctorSchedules",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_DoctorSchedules_DepartmentId",
                table: "DoctorSchedules",
                column: "DepartmentId");

            migrationBuilder.AddForeignKey(
                name: "FK_DoctorSchedules_Departments_DepartmentId",
                table: "DoctorSchedules",
                column: "DepartmentId",
                principalTable: "Departments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DoctorSchedules_Departments_DepartmentId",
                table: "DoctorSchedules");

            migrationBuilder.DropIndex(
                name: "IX_DoctorSchedules_DepartmentId",
                table: "DoctorSchedules");

            migrationBuilder.DropColumn(
                name: "DepartmentId",
                table: "DoctorSchedules");
        }
    }
}
