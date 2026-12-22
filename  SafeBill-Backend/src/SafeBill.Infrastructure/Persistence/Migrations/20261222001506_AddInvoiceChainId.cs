using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeBill.Infrastructure.Persistence.Migrations
{
    public partial class AddInvoiceChainId : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ChainId",
                table: "Invoices",
                type: "int",
                nullable: false,
                defaultValue: 5042002);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ChainId",
                table: "Invoices");
        }
    }
}