using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Invoices;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Invoices.Services;

public sealed record InvoicePdfDocument(
    string InvoiceNumber,
    string FileName,
    string IssuerName,
    byte[] Content);

public sealed class InvoicePdfService(AppDbContext db)
{
    private const string TextColor = "#101828";
    private const string MutedColor = "#667085";
    private const string LineColor = "#E4E7EC";
    private const string LightBackground = "#F8FAFC";
    private const string MonoFont = "Lato";

    public async Task<InvoicePdfDocument?> CreateAsync(
        Guid userId,
        Guid invoiceId,
        CancellationToken cancellationToken = default)
    {
        var invoice = await db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(
                item => item.Id == invoiceId && item.UserId == userId,
                cancellationToken);

        if (invoice is null)
            return null;

        var user = await db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == userId, cancellationToken);

        var invoiceNumber = CreateInvoiceNumber(invoice.Id);
        var issuerName = user?.BusinessName?.Trim();

        if (string.IsNullOrWhiteSpace(issuerName))
        {
            issuerName = string.IsNullOrWhiteSpace(user?.WalletAddress)
                ? user?.FullName?.Trim()
                : null;
        }

        if (string.IsNullOrWhiteSpace(issuerName))
            issuerName = "Your business";

        return new InvoicePdfDocument(
            invoiceNumber,
            $"invoice-{invoiceNumber}.pdf",
            issuerName,
            Generate(invoice, user, invoiceNumber, issuerName));
    }

    private static byte[] Generate(
        Invoice invoice,
        ApplicationUser? user,
        string invoiceNumber,
        string issuerName)
    {
        var borderColor = NormalizeColor(user?.ReceiptBorderColor);
        var outstanding = Math.Max(invoice.Amount - invoice.AmountPaid, 0m);
        var status = invoice.Status.ToString().ToUpperInvariant();

        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(34);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(style =>
                    style.FontSize(10).FontColor(TextColor));

                page.Content()
                    .Border(2)
                    .BorderColor(borderColor)
                    .Padding(28)
                    .Column(column =>
                    {
                        RenderHeader(column, user, issuerName, invoiceNumber, invoice.CreatedAt);
                        Divider(column);
                        RenderBillTo(column, invoice, status);
                        RenderDescription(column, invoice);
                        RenderTotals(column, invoice, outstanding);
                        RenderPaymentInstructions(column, invoice);
                        RenderFooter(column, invoiceNumber);
                    });
            });
        });

        return document.GeneratePdf();
    }

    private static void RenderHeader(
        ColumnDescriptor column,
        ApplicationUser? user,
        string issuerName,
        string invoiceNumber,
        DateTimeOffset createdAt)
    {
        column.Item().Row(row =>
        {
            row.RelativeItem().Column(details =>
            {
                var logo = TryDecodeLogo(user?.ReceiptLogoDataUrl);
                if (logo is not null)
                {
                    details.Item().Height(54).PaddingBottom(8)
                        .Image(logo).FitArea();
                }

                details.Item().Text(issuerName)
                    .FontSize(17).SemiBold();

                if (!string.IsNullOrWhiteSpace(user?.Email))
                {
                    details.Item().PaddingTop(3).Text(user.Email)
                        .FontSize(9).FontColor(MutedColor);
                }

                if (!string.IsNullOrWhiteSpace(user?.Location))
                {
                    details.Item().PaddingTop(2).Text(user.Location)
                        .FontSize(9).FontColor(MutedColor);
                }
            });

            row.ConstantItem(180).AlignRight().Column(details =>
            {
                details.Item().AlignRight().Text("INVOICE")
                    .FontSize(26).SemiBold();
                details.Item().PaddingTop(5).AlignRight()
                    .Text(invoiceNumber)
                    .FontFamily(MonoFont).FontSize(9);
                details.Item().PaddingTop(5).AlignRight()
                    .Text($"Issued {createdAt:dd MMM yyyy}")
                    .FontSize(9).FontColor(MutedColor);
            });
        });
    }

    private static void RenderBillTo(
        ColumnDescriptor column,
        Invoice invoice,
        string status)
    {
        column.Item().PaddingTop(18).Row(row =>
        {
            row.RelativeItem().Column(details =>
            {
                details.Item().Text("BILL TO")
                    .FontSize(8).SemiBold().FontColor(MutedColor);
                details.Item().PaddingTop(6).Text(invoice.ClientRef)
                    .FontSize(14).SemiBold();
            });

            row.ConstantItem(150).AlignRight().Column(details =>
            {
                details.Item().AlignRight().Text("STATUS")
                    .FontSize(8).SemiBold().FontColor(MutedColor);
                details.Item().PaddingTop(6).AlignRight().Text(status)
                    .FontSize(10).SemiBold();
            });
        });
    }

    private static void RenderDescription(ColumnDescriptor column, Invoice invoice)
    {
        column.Item().PaddingTop(28).BorderBottom(1)
            .BorderColor(LineColor).PaddingBottom(9)
            .Row(row =>
            {
                row.RelativeItem().Text("DESCRIPTION")
                    .FontSize(8).SemiBold().FontColor(MutedColor);
                row.ConstantItem(150).AlignRight().Text("AMOUNT")
                    .FontSize(8).SemiBold().FontColor(MutedColor);
            });

        column.Item().PaddingVertical(14).BorderBottom(1)
            .BorderColor(LineColor).Row(row =>
            {
                row.RelativeItem().Text(
                    string.IsNullOrWhiteSpace(invoice.Memo)
                        ? "Invoice payment"
                        : invoice.Memo)
                    .FontSize(10);

                row.ConstantItem(150).AlignRight()
                    .Text($"{invoice.Amount:N2} {invoice.Currency}")
                    .FontFamily(MonoFont).FontSize(10);
            });
    }

    private static void RenderTotals(
        ColumnDescriptor column,
        Invoice invoice,
        decimal outstanding)
    {
        column.Item().PaddingTop(18).AlignRight().Width(250).Column(details =>
        {
            TotalRow(details, "Invoice total", invoice.Amount, invoice.Currency);
            TotalRow(details, "Amount received", invoice.AmountPaid, invoice.Currency);

            details.Item().PaddingTop(7).BorderTop(1).BorderColor(LineColor)
                .PaddingTop(9).Row(row =>
                {
                    row.RelativeItem().Text("BALANCE DUE")
                        .FontSize(10).SemiBold();
                    row.ConstantItem(120).AlignRight()
                        .Text($"{outstanding:N2} {invoice.Currency}")
                        .FontFamily(MonoFont).FontSize(12).SemiBold();
                });
        });
    }

    private static void TotalRow(
        ColumnDescriptor column,
        string label,
        decimal amount,
        string currency)
    {
        column.Item().PaddingBottom(7).Row(row =>
        {
            row.RelativeItem().Text(label)
                .FontSize(9).FontColor(MutedColor);
            row.ConstantItem(120).AlignRight().Text($"{amount:N2} {currency}")
                .FontFamily(MonoFont).FontSize(9);
        });
    }

    private static void RenderPaymentInstructions(ColumnDescriptor column, Invoice invoice)
    {
        column.Item().PaddingTop(25).Background(LightBackground)
            .Padding(14).Column(details =>
            {
                details.Item().Text("PAYMENT INSTRUCTIONS")
                    .FontSize(8).SemiBold().FontColor(MutedColor);
                details.Item().PaddingTop(6).Text(
                    $"Send {invoice.Currency} to the payment address below:")
                    .FontSize(9);
                details.Item().PaddingTop(6).Text(invoice.LinkId)
                    .FontFamily(MonoFont).FontSize(8);
            });
    }

    private static void RenderFooter(ColumnDescriptor column, string invoiceNumber)
    {
        column.Item().PaddingTop(24).LineHorizontal(1).LineColor(LineColor);
        column.Item().PaddingTop(10).Text(
            $"Thank you for your business. Keep this invoice for your records. Reference: {invoiceNumber}.")
            .FontSize(8).FontColor(MutedColor);
        column.Item().PaddingTop(4).Text("Generated by SafeBill")
            .FontSize(8).FontColor(MutedColor);
    }

    private static void Divider(ColumnDescriptor column)
    {
        column.Item().PaddingTop(18).LineHorizontal(1).LineColor(LineColor);
    }

    private static string CreateInvoiceNumber(Guid id) =>
        $"SB-INV-{id.ToString("N")[..8].ToUpperInvariant()}";

    private static string NormalizeColor(string? value)
    {
        if (!string.IsNullOrWhiteSpace(value) &&
            Regex.IsMatch(value, "^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$"))
        {
            return value;
        }

        return "#EC7357";
    }

    private static byte[]? TryDecodeLogo(string? dataUrl)
    {
        if (string.IsNullOrWhiteSpace(dataUrl))
            return null;

        var comma = dataUrl.IndexOf(',');
        if (comma < 0)
            return null;

        var header = dataUrl[..comma];
        var isRaster =
            header.Contains("image/png", StringComparison.OrdinalIgnoreCase) ||
            header.Contains("image/jpeg", StringComparison.OrdinalIgnoreCase);

        if (!isRaster)
            return null;

        try
        {
            return Convert.FromBase64String(dataUrl[(comma + 1)..]);
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
