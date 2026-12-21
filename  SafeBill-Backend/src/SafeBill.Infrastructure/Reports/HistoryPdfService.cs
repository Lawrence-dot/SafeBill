
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Reports;

public class HistoryPdfService(AppDbContext db)
{
    public async Task<byte[]> GenerateTransactionsPdfAsync(
        Guid userId,
        TransactionHistoryRequest request,
        CancellationToken cancellationToken = default)
    {
        ValidateTransactionFilters(request);

        var incomingQuery =
            from payment in db.PaymentEvents.AsNoTracking()
            join invoice in db.Invoices.AsNoTracking()
                on payment.InvoiceId equals invoice.Id
            where invoice.UserId == userId
            select new { payment, invoice };

        var outgoingQuery = db.Withdrawals
            .AsNoTracking()
            .Where(w => w.UserId == userId);

        if (string.Equals(request.Direction, "outgoing",
                StringComparison.OrdinalIgnoreCase))
            incomingQuery = incomingQuery.Where(x => false);

        if (string.Equals(request.Direction, "incoming",
                StringComparison.OrdinalIgnoreCase))
            outgoingQuery = outgoingQuery.Where(x => false);

        if (request.From.HasValue)
        {
            incomingQuery = incomingQuery.Where(
                x => x.payment.DetectedAt >= request.From.Value);

            outgoingQuery = outgoingQuery.Where(
                x => x.CreatedAt >= request.From.Value);
        }

        if (request.To.HasValue)
        {
            incomingQuery = incomingQuery.Where(
                x => x.payment.DetectedAt <= request.To.Value);

            outgoingQuery = outgoingQuery.Where(
                x => x.CreatedAt <= request.To.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim();

            incomingQuery = incomingQuery.Where(x =>
                x.payment.TxHash.Contains(search) ||
                x.invoice.ClientRef.Contains(search));

            outgoingQuery = outgoingQuery.Where(w =>
                (w.TransactionHash != null &&
                 w.TransactionHash.Contains(search)) ||
                w.RecipientAddress.Contains(search));
        }

        var incoming = await incomingQuery.ToListAsync(cancellationToken);
        var outgoing = await outgoingQuery.ToListAsync(cancellationToken);

        var rows = new List<TransactionRow>();

        foreach (var item in incoming)
        {
            rows.Add(new TransactionRow(
                item.payment.DetectedAt,
                "Incoming",
                "Completed",
                item.payment.Amount + item.payment.RelayFee,
                item.payment.RelayFee,
                item.payment.Amount,
                item.invoice.Currency,
                item.invoice.ClientRef,
                item.payment.ChainId,
                item.payment.TxHash,
                null));
        }

        foreach (var item in outgoing)
        {
            var status = item.Status.ToString();

            rows.Add(new TransactionRow(
                item.CreatedAt,
                "Outgoing",
                status,
                item.GrossAmount,
                item.RelayFee,
                item.NetAmount,
                item.Currency,
                null,
                item.ChainId,
                item.TransactionHash,
                item.RecipientAddress));
        }

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            rows = rows.Where(row =>
                string.Equals(
                    row.Status,
                    request.Status,
                    StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        rows = rows
            .OrderByDescending(row => row.Date)
            .ToList();

        var reportRows = rows.Select(row => new[]
        {
            row.Date.ToString("dd MMM yyyy HH:mm"),
            row.Direction,
            row.Status,
            FormatAmount(row.GrossAmount),
            FormatAmount(row.FeeAmount),
            FormatAmount(row.NetAmount),
            row.Currency,
            row.Reference ?? "-",
            row.TransactionHash ?? "-",
            row.RecipientAddress ?? "-"
        }).ToList();

        return GeneratePdf(
            "Transaction History",
            $"Total transactions: {rows.Count:N0}",
            [
                "Date",
                "Direction",
                "Status",
                "Gross",
                "Fee",
                "Net",
                "Currency",
                "Reference",
                "Transaction Hash",
                "Recipient"
            ],
            reportRows);
    }

    public async Task<byte[]> GenerateInvoicesPdfAsync(
        Guid userId,
        string? status,
        string? q,
        CancellationToken cancellationToken = default)
    {
        var invoices = await db.Invoices
            .AsNoTracking()
            .Where(i => i.UserId == userId)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(status))
        {
            invoices = invoices
                .Where(i => string.Equals(
                    i.Status.ToString(),
                    status,
                    StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var search = q.Trim();

            invoices = invoices
                .Where(i =>
                    i.ClientRef.Contains(search) ||
                    i.Id.ToString().Contains(search))
                .ToList();
        }

        var rows = invoices.Select(invoice => new[]
        {
            invoice.ClientRef,
            invoice.Status.ToString(),
            FormatAmount(invoice.Amount),
            FormatAmount(invoice.AmountPaid),
            FormatAmount(invoice.Amount - invoice.AmountPaid),
            invoice.Currency,
            invoice.CreatedAt.ToString("dd MMM yyyy HH:mm"),
            invoice.PaidAt?.ToString("dd MMM yyyy HH:mm") ?? "-"
        }).ToList();

        return GeneratePdf(
            "Invoice History",
            $"Total invoices: {invoices.Count:N0}",
            [
                "Invoice Reference",
                "Status",
                "Invoice Amount",
                "Amount Paid",
                "Balance",
                "Currency",
                "Created",
                "Paid Date"
            ],
            rows);
    }

    public async Task<byte[]> GenerateReceiptsPdfAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var receipts = await db.Receipts
            .AsNoTracking()
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

        var rows = receipts.Select(receipt => new[]
        {
            receipt.ReceiptNumber,
            receipt.Kind.ToString(),
            receipt.IssuerName,
            receipt.ClientName,
            FormatAmount(receipt.Amount),
            receipt.Currency,
            receipt.PaidAt.ToString("dd MMM yyyy HH:mm"),
            receipt.TxHash ?? "-",
            receipt.CreatedAt.ToString("dd MMM yyyy HH:mm")
        }).ToList();

        return GeneratePdf(
            "Receipt History",
            $"Total receipts: {receipts.Count:N0}",
            [
                "Receipt Number",
                "Type",
                "Issuer",
                "Customer",
                "Amount",
                "Currency",
                "Payment Date",
                "Transaction Hash",
                "Created"
            ],
            rows);
    }

    private static void ValidateTransactionFilters(
        TransactionHistoryRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.Direction) &&
            !new[] { "incoming", "outgoing" }.Contains(
                request.Direction,
                StringComparer.OrdinalIgnoreCase))
        {
            throw new ArgumentException(
                "Direction must be incoming or outgoing.");
        }

        if (request.From.HasValue &&
            request.To.HasValue &&
            request.From.Value > request.To.Value)
        {
            throw new ArgumentException(
                "The start date cannot be later than the end date.");
        }

        if (!string.IsNullOrWhiteSpace(request.Status) &&
            !new[] { "pending", "completed", "failed", "authorized" }
                .Contains(request.Status, StringComparer.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Invalid transaction status.");
        }
    }

    private static byte[] GeneratePdf(
        string title,
        string summary,
        string[] headers,
        List<string[]> rows)
    {
        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(25);
                page.DefaultTextStyle(style =>
                    style.FontSize(8).FontFamily("Lato"));

                page.Header().Column(column =>
                {
                    column.Item()
                        .Text("SafeBill")
                        .FontSize(11)
                        .Bold()
                        .FontColor(Colors.Blue.Darken2);

                    column.Item()
                        .PaddingTop(8)
                        .Text(title)
                        .FontSize(19)
                        .Bold();

                    column.Item()
                        .PaddingTop(4)
                        .Text(summary)
                        .FontSize(9)
                        .FontColor(Colors.Grey.Darken1);

                    column.Item()
                        .PaddingTop(3)
                        .Text($"Generated: {DateTime.UtcNow:dd MMM yyyy HH:mm} UTC")
                        .FontSize(8)
                        .FontColor(Colors.Grey.Darken1);

                    column.Item()
                        .PaddingTop(12)
                        .LineHorizontal(1)
                        .LineColor(Colors.Grey.Lighten2);
                });

                page.Content()
                    .PaddingTop(15)
                    .Table(table =>
                    {
                        table.ColumnsDefinition(columns =>
                        {
                            foreach (var _ in headers)
                                columns.RelativeColumn();
                        });

                        table.Header(header =>
                        {
                            foreach (var heading in headers)
                            {
                                header.Cell()
                                    .Element(HeaderCell)
                                    .Text(heading)
                                    .FontSize(7)
                                    .Bold()
                                    .FontColor(Colors.White);
                            }
                        });

                        foreach (var row in rows)
                        {
                            foreach (var value in row)
                            {
                                table.Cell()
                                    .Element(BodyCell)
                                    .Text(value)
                                    .FontSize(7);
                            }
                        }
                    });

                page.Footer()
                    .AlignRight()
                    .Text(text =>
                    {
                        text.Span("Page ");
                        text.CurrentPageNumber();
                        text.Span(" of ");
                        text.TotalPages();
                    });
            });
        }).GeneratePdf();
    }

    private static IContainer HeaderCell(IContainer container)
    {
        return container
            .Background(Colors.Blue.Darken2)
            .PaddingVertical(7)
            .PaddingHorizontal(4);
    }

    private static IContainer BodyCell(IContainer container)
    {
        return container
            .BorderBottom(0.5f)
            .BorderColor(Colors.Grey.Lighten2)
            .PaddingVertical(6)
            .PaddingHorizontal(4);
    }

    private static string FormatAmount(decimal amount)
    {
        return amount.ToString("#,##0.00");
    }

    private sealed record TransactionRow(
        DateTimeOffset Date,
        string Direction,
        string Status,
        decimal GrossAmount,
        decimal FeeAmount,
        decimal NetAmount,
        string Currency,
        string? Reference,
        int ChainId,
        string? TransactionHash,
        string? RecipientAddress);
}
