using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class WalletAuth : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "WalletAddress",
                table: "AspNetUsers",
                type: "nvarchar(42)",
                maxLength: 42,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "WalletNonces",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Address = table.Column<string>(type: "nvarchar(42)", maxLength: 42, nullable: false),
                    Nonce = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    UsedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WalletNonces", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_WalletAddress",
                table: "AspNetUsers",
                column: "WalletAddress",
                unique: true,
                filter: "[WalletAddress] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_WalletNonces_Address_UsedAt",
                table: "WalletNonces",
                columns: new[] { "Address", "UsedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "WalletNonces");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_WalletAddress",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "WalletAddress",
                table: "AspNetUsers");
        }
    }
}
