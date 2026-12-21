using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddHinkalSettlementPayments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_PaymentEvents_TxHash_InvoiceId",
                table: "PaymentEvents");

            migrationBuilder.AlterColumn<decimal>(
                name: "Amount",
                table: "PaymentEvents",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,2)",
                oldPrecision: 18,
                oldScale: 2);

            migrationBuilder.AddColumn<int>(
                name: "ChainId",
                table: "PaymentEvents",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<long>(
                name: "LogIndex",
                table: "PaymentEvents",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<decimal>(
                name: "RelayFee",
                table: "PaymentEvents",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "TokenAddress",
                table: "PaymentEvents",
                type: "nvarchar(42)",
                maxLength: 42,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "VaultAddress",
                table: "PaymentEvents",
                type: "nvarchar(42)",
                maxLength: 42,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AlterColumn<decimal>(
                name: "AmountPaid",
                table: "Invoices",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,2)",
                oldPrecision: 18,
                oldScale: 2);

            migrationBuilder.AlterColumn<decimal>(
                name: "Amount",
                table: "Invoices",
                type: "decimal(18,6)",
                precision: 18,
                scale: 6,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,2)",
                oldPrecision: 18,
                oldScale: 2);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentEvents_ChainId_TxHash_LogIndex",
                table: "PaymentEvents",
                columns: new[] { "ChainId", "TxHash", "LogIndex" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentEvents_VaultAddress",
                table: "PaymentEvents",
                column: "VaultAddress");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_PaymentEvents_ChainId_TxHash_LogIndex",
                table: "PaymentEvents");

            migrationBuilder.DropIndex(
                name: "IX_PaymentEvents_VaultAddress",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "ChainId",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "LogIndex",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "RelayFee",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "TokenAddress",
                table: "PaymentEvents");

            migrationBuilder.DropColumn(
                name: "VaultAddress",
                table: "PaymentEvents");

            migrationBuilder.AlterColumn<decimal>(
                name: "Amount",
                table: "PaymentEvents",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,6)",
                oldPrecision: 18,
                oldScale: 6);

            migrationBuilder.AlterColumn<decimal>(
                name: "AmountPaid",
                table: "Invoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,6)",
                oldPrecision: 18,
                oldScale: 6);

            migrationBuilder.AlterColumn<decimal>(
                name: "Amount",
                table: "Invoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,6)",
                oldPrecision: 18,
                oldScale: 6);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentEvents_TxHash_InvoiceId",
                table: "PaymentEvents",
                columns: new[] { "TxHash", "InvoiceId" },
                unique: true);
        }
    }
}
