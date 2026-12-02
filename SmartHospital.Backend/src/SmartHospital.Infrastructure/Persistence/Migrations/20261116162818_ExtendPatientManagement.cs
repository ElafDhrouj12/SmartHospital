using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartHospital.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ExtendPatientManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ArchivedByUserId",
                table: "Patients",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsTemporary",
                table: "Patients",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "UpdatedByUserId",
                table: "Patients",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Patients_ArchivedByUserId",
                table: "Patients",
                column: "ArchivedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Patients_IsTemporary",
                table: "Patients",
                column: "IsTemporary");

            migrationBuilder.CreateIndex(
                name: "IX_Patients_UpdatedByUserId",
                table: "Patients",
                column: "UpdatedByUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Patients_AspNetUsers_ArchivedByUserId",
                table: "Patients",
                column: "ArchivedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Patients_AspNetUsers_UpdatedByUserId",
                table: "Patients",
                column: "UpdatedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Patients_AspNetUsers_ArchivedByUserId",
                table: "Patients");

            migrationBuilder.DropForeignKey(
                name: "FK_Patients_AspNetUsers_UpdatedByUserId",
                table: "Patients");

            migrationBuilder.DropIndex(
                name: "IX_Patients_ArchivedByUserId",
                table: "Patients");

            migrationBuilder.DropIndex(
                name: "IX_Patients_IsTemporary",
                table: "Patients");

            migrationBuilder.DropIndex(
                name: "IX_Patients_UpdatedByUserId",
                table: "Patients");

            migrationBuilder.DropColumn(
                name: "ArchivedByUserId",
                table: "Patients");

            migrationBuilder.DropColumn(
                name: "IsTemporary",
                table: "Patients");

            migrationBuilder.DropColumn(
                name: "UpdatedByUserId",
                table: "Patients");
        }
    }
}
