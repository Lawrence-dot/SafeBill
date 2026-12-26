using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddReceiptFooterAndDisplayOptions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "FooterDesign",
                table: "Receipts",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FooterMessage",
                table: "Receipts",
                type: "nvarchar(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowMemo",
                table: "Receipts",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowPaymentBreakdown",
                table: "Receipts",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowQr",
                table: "Receipts",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowTransactionRefs",
                table: "Receipts",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiptFooterDesign",
                table: "AspNetUsers",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiptFooterMessage",
                table: "AspNetUsers",
                type: "nvarchar(160)",
                maxLength: 160,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ReceiptShowMemo",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ReceiptShowPaymentBreakdown",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ReceiptShowQr",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ReceiptShowTransactionRefs",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "FooterDesign",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "FooterMessage",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "ShowMemo",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "ShowPaymentBreakdown",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "ShowQr",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "ShowTransactionRefs",
                table: "Receipts");

            migrationBuilder.DropColumn(
                name: "ReceiptFooterDesign",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptFooterMessage",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptShowMemo",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptShowPaymentBreakdown",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptShowQr",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "ReceiptShowTransactionRefs",
                table: "AspNetUsers");
        }
    }
}
