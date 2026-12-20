using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PartialPaymentsAndReceiptCustomization : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Receipts_InvoiceId",
                table: "Receipts");

            migrationBuilder.AddColumn<string>(
                name: "BorderColor",
                table: "Receipts",
                type: "nvarchar(9)",
                maxLength: 9,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LogoDataUrl",
                table: "Receipts",
                type: "nvarchar(max)",
                maxLength: 400000,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PaymentEventId",
                table: "Receipts",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<decimal>(
                name: "Amount",
                table: "PaymentEvents",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "AmountPaid",
                table: "Invoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "ReceiptBorderColor",
                table: "AspNetUsers",
                type: "nvarchar(9)",
                maxLength: 9,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiptLogoDataUrl",
                table: "AspNetUsers",
                type: "nvarchar(max)",
                maxLength: 400000,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Receipts_InvoiceId",
                table: "Receipts",
                column: "InvoiceId");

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

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Receipts_PaymentEvents_PaymentEventId",
                table: "Receipts");

            migrationBuilder.DropIndex(
                name: "IX_Receipts_InvoiceId",
                table: "Receipts");

            migrationBuilder.DropIndex(
                name: "IX_Receipts_PaymentEventId",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "BorderColor",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "LogoDataUrl",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "PaymentEventId",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "Amount",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "AmountPaid",
                table: "Invoices");

            migrationBuilder.DropColumn(
                name: "ReceiptBorderColor",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptLogoDataUrl",
                table: "AspNetUsers");

            migrationBuilder.CreateIndex(
                name: "IX_Receipts_InvoiceId",
                table: "Receipts",
                column: "InvoiceId",
                unique: true);
        }
    }
}
