using System.Text.Json;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SafeBill.Application.Features.Receipts.DTOs;

namespace SafeBill.Infrastructure.Receipts.Services;

public class ReceiptPdfService
{
    private const string MutedColor = "#566175";
    private const string TextColor = "#1D2A38";
    private const string LineColor = "#CCD2E2";
    private const string SuccessColor = "#076A57";
    private const string WarningColor = "#49616F";
    private const string WarningTint = "#EEF1F8";
    private const string TrackColor = "#D8DDEF";

    // QuestPDF 2026.9+ no longer uses system fonts, so only bundled fonts are safe.
    // Swap this for a mono font family once you deploy a font file with the app.
    private const string MonoFont = "Lato";

    public byte[] Generate(ReceiptResponse r)
    {
        var borderColor = string.IsNullOrWhiteSpace(r.BorderColor)
            ? "#45B69C"
            : r.BorderColor;

        var isSettlement = string.Equals(r.Kind, "settlement", StringComparison.OrdinalIgnoreCase);
        var isPartial = !isSettlement && r.Amount < r.InvoiceAmount;

        var doc = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A5);
                page.Margin(24);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(t => t.FontSize(10).FontColor(TextColor));

                page.Content()
                    .Border(2)
                    .BorderColor(borderColor)
                    .Padding(24)
                    .Column(col =>
                    {
                        RenderHeader(col, r, isSettlement, isPartial);
                        if (isPartial) RenderPartialBanner(col);
                        Divider(col);
                        RenderAmountHero(col, r, isSettlement, isPartial);
                        Divider(col);
                        RenderDetails(col, r, isPartial);
                        RenderTransactions(col, r, isSettlement);
                        RenderNotes(col, r);
                        RenderFooter(col, r, isSettlement, isPartial);
                    });
            });
        });

        return doc.GeneratePdf();
    }

    // ── Header ───────────────────────────────────────────────────────────
    private static void RenderHeader(
        ColumnDescriptor col, ReceiptResponse r, bool isSettlement, bool isPartial)
    {
        col.Item().Row(row =>
        {
            row.RelativeItem().Column(c =>
            {
                c.Item().Text("SAFEBILL")
                    .FontSize(9)
                    .FontColor(MutedColor)
                    .LetterSpacing(0.05f);

                c.Item().Text(isSettlement
                        ? "Settlement Receipt"
                        : isPartial ? "Partial Payment Receipt" : "Payment Receipt")
                    .FontSize(22)
                    .SemiBold();
            });

            row.ConstantItem(140).Column(c =>
            {
                c.Item().AlignRight().Text("Receipt no.")
                    .FontSize(8).FontColor(MutedColor);
                c.Item().AlignRight().Text(r.ReceiptNumber)
                    .FontFamily(MonoFont).FontSize(10);
            });
        });
    }

    // ── Partial payment banner ───────────────────────────────────────────
    private static void RenderPartialBanner(ColumnDescriptor col)
    {
        col.Item().PaddingTop(10)
            .Background(WarningTint)
            .Border(1).BorderColor(WarningColor)
            .Padding(8).AlignCenter()
            .Text("PARTIAL PAYMENT — INVOICE NOT YET FULLY PAID")
            .FontSize(9).SemiBold()
            .FontColor(WarningColor).LetterSpacing(0.05f);
    }

    // ── Amount hero ──────────────────────────────────────────────────────
    private static void RenderAmountHero(
        ColumnDescriptor col,
        ReceiptResponse r,
        bool isSettlement,
        bool isPartial)
    {
        col.Item().Row(row =>
        {
            row.RelativeItem().Column(c =>
            {
                // Status banner — one of three
                if (isSettlement)
                {
                    c.Item().PaddingBottom(4).Text("PAID IN FULL")
                        .FontSize(9).SemiBold()
                        .FontColor(SuccessColor).LetterSpacing(0.1f);
                }

                c.Item().Text("Amount paid")
                    .FontSize(9).FontColor(MutedColor);

                c.Item().Text($"{r.Amount:N2} {r.Currency}")
                    .FontFamily(MonoFont).FontSize(26).SemiBold();

                // Partial context line
                if (isPartial)
                {
                    var pct = r.InvoiceAmount > 0
                        ? (r.Amount / r.InvoiceAmount) * 100
                        : 0;
                    c.Item().PaddingTop(4)
                        .Text($"{r.Amount:N2} of {r.InvoiceAmount:N2} {r.Currency} invoice total ({pct:F0}%)")
                        .FontSize(9).FontColor(MutedColor);

                    // Progress bar: share of the invoice covered by this payment.
                    var filled = (float)Math.Clamp(pct, 1m, 99m);
                    c.Item().PaddingTop(8).Row(bar =>
                    {
                        bar.RelativeItem(filled).Height(6).Background(WarningColor);
                        bar.RelativeItem(100f - filled).Height(6).Background(TrackColor);
                    });
                }

                // PAID seal — only for single-payment full or settlement
                if (isSettlement || (!isPartial && r.Amount >= r.InvoiceAmount))
                {
                    c.Item().PaddingTop(8).Text("PAID")
                        .FontSize(10).SemiBold()
                        .FontColor(SuccessColor).LetterSpacing(0.1f);
                }
            });

            row.ConstantItem(120).AlignRight().Column(c =>
            {
                var logo = TryDecodeLogo(r.LogoDataUrl);
                if (logo is null) return;

                c.Item().Height(70).Image(logo).FitArea();
            });
        });
    }

    // ── Details grid ─────────────────────────────────────────────────────
    private static void RenderDetails(ColumnDescriptor col, ReceiptResponse r, bool isPartial)
    {
        col.Item().Column(c =>
        {
            FieldRow(c, "Issued by", r.IssuerName);
            FieldRow(c, "Paid by", r.ClientName);
            if (isPartial)
                FieldRow(c, "Invoice total", $"{r.InvoiceAmount:N2} {r.Currency}");
            FieldRow(c, "Paid on", r.PaidAt.ToString("yyyy-MM-dd HH:mm 'UTC'"));
            if (!string.IsNullOrWhiteSpace(r.Memo))
                FieldRow(c, "For", r.Memo!);
            FieldRow(c, "Destination", r.VaultAddress, mono: true, small: true);

            if (!string.IsNullOrWhiteSpace(r.PaymentTxHashes)
                && string.Equals(r.Kind, "settlement", StringComparison.OrdinalIgnoreCase))
            {
                var txCount = TryParseTxHashes(r.PaymentTxHashes).Count;
                FieldRow(c, "Payments included", $"{txCount} transaction{(txCount == 1 ? "" : "s")}");
            }
        });
    }

    // ── Transaction block ────────────────────────────────────────────────
    private static void RenderTransactions(
        ColumnDescriptor col, ReceiptResponse r, bool isSettlement)
    {
        // Single transaction (payment receipt)
        if (!isSettlement && !string.IsNullOrWhiteSpace(r.TxHash))
        {
            col.Item().PaddingTop(12).Padding(10).Background("#F3F5FB").Column(c =>
            {
                c.Item().Text("Transaction")
                    .FontSize(8).FontColor(MutedColor);
                c.Item().Text(r.TxHash)
                    .FontFamily(MonoFont).FontSize(8);
            });
            return;
        }

        // Multiple transactions (settlement receipt)
        if (isSettlement && !string.IsNullOrWhiteSpace(r.PaymentTxHashes))
        {
            var hashes = TryParseTxHashes(r.PaymentTxHashes);
            if (hashes.Count == 0) return;

            col.Item().PaddingTop(12).Padding(10).Background("#F3F5FB").Column(c =>
            {
                c.Item().PaddingBottom(4).Text("Payments included in this settlement")
                    .FontSize(8).FontColor(MutedColor);

                foreach (var h in hashes)
                {
                    c.Item().Text(h)
                        .FontFamily(MonoFont).FontSize(8);
                }
            });
        }
    }

    // ── Notes ────────────────────────────────────────────────────────────
    private static void RenderNotes(ColumnDescriptor col, ReceiptResponse r)
    {
        if (string.IsNullOrWhiteSpace(r.Notes)) return;

        col.Item().PaddingTop(12).Column(c =>
        {
            c.Item().Text("Notes")
                .FontSize(8).FontColor(MutedColor);
            c.Item().PaddingTop(2).Text(r.Notes)
                .FontSize(10);
        });
    }

    // ── Footer ───────────────────────────────────────────────────────────
    private static void RenderFooter(
        ColumnDescriptor col,
        ReceiptResponse r,
        bool isSettlement,
        bool isPartial)
    {
        col.Item().PaddingTop(20).LineHorizontal(1).LineColor(LineColor);

        string footer;
        var invoiceShort = r.InvoiceId.ToString("N")[..8];

        if (isSettlement)
        {
            var txCount = TryParseTxHashes(r.PaymentTxHashes ?? "[]").Count;
            footer =
                $"This settlement receipt confirms that invoice #{invoiceShort} was paid in full — " +
                $"{r.Amount:N2} {r.Currency} received across {txCount} payment{(txCount == 1 ? "" : "s")}. " +
                $"Payment was received privately via Hinkal. " +
                $"Verify authenticity at /verify/{r.ReceiptNumber}.";
        }
        else if (isPartial)
        {
            footer =
                $"This receipt confirms a partial payment of {r.Amount:N2} {r.Currency} " +
                $"toward invoice #{invoiceShort} (total {r.InvoiceAmount:N2} {r.Currency}). " +
                $"This is a partial payment receipt: the invoice is not yet fully paid, " +
                $"and this receipt does not confirm full payment. " +
                $"Verify authenticity at /verify/{r.ReceiptNumber}.";
        }
        else
        {
            footer =
                $"This receipt confirms payment of invoice #{invoiceShort}. " +
                $"Payment was received privately via Hinkal. " +
                $"Verify authenticity at /verify/{r.ReceiptNumber}.";
        }

        col.Item().PaddingTop(10).Text(footer)
            .FontSize(8).FontColor(MutedColor);
    }

    // ── Helpers ──────────────────────────────────────────────────────────
    private static void Divider(ColumnDescriptor col)
    {
        col.Item().PaddingVertical(14).LineHorizontal(1).LineColor(LineColor);
    }

    private static void FieldRow(
        ColumnDescriptor col,
        string label,
        string value,
        bool mono = false,
        bool small = false)
    {
        col.Item().PaddingBottom(6).Row(row =>
        {
            row.ConstantItem(110).Text(label)
                .FontSize(9).FontColor(MutedColor);

            var text = row.RelativeItem().Text(value);
            if (mono) text.FontFamily(MonoFont);
            text.FontSize(small ? 8 : 10);
        });
    }

    private static byte[]? TryDecodeLogo(string? dataUrl)
    {
        if (string.IsNullOrWhiteSpace(dataUrl)) return null;

        var comma = dataUrl.IndexOf(',');
        if (comma < 0) return null;

        // Only embed raster formats QuestPDF can decode (it cannot draw SVG).
        var header = dataUrl[..comma];
        var isRaster =
            header.Contains("image/png", StringComparison.OrdinalIgnoreCase) ||
            header.Contains("image/jpeg", StringComparison.OrdinalIgnoreCase);
        if (!isRaster) return null;

        try { return Convert.FromBase64String(dataUrl[(comma + 1)..]); }
        catch (FormatException) { return null; }
    }

    private static List<string> TryParseTxHashes(string json)
    {
        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(json);
            return list?.Where(s => !string.IsNullOrWhiteSpace(s)).ToList()
                ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }
}
