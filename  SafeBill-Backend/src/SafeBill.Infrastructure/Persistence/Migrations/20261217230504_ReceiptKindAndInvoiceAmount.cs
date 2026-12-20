using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReceiptKindAndInvoiceAmount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Receipts_PaymentEvents_PaymentEventId",
                table: "Receipts");

            migrationBuilder.DropIndex(
                name: "IX_Receipts_PaymentEventId",
                table: "Receipts");

            migrationBuilder.AlterColumn<Guid>(
                name: "PaymentEventId",
                table: "Receipts",
                type: "uniqueidentifier",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uniqueidentifier");

            migrationBuilder.AddColumn<decimal>(
                name: "InvoiceAmount",
                table: "Receipts",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "Kind",
                table: "Receipts",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "PaymentTxHashes",
                table: "Receipts",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Receipts_PaymentEventId",
                table: "Receipts",
                column: "PaymentEventId",
                unique: true,
                filter: "[PaymentEventId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Receipts_PaymentEventId",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "InvoiceAmount",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "Kind",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "PaymentTxHashes",
                table: "Receipts");

            migrationBuilder.AlterColumn<Guid>(
                name: "PaymentEventId",
                table: "Receipts",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uniqueidentifier",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Receipts_PaymentEventId",
                table: "Receipts",
                column: "PaymentEventId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Receipts_PaymentEvents_PaymentEventId",
                table: "Receipts",
                column: "PaymentEventId",
                principalTable: "PaymentEvents",
                principalColumn: "Id");
        }
    }
}
