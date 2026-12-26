using System.Text.Json;
using System.Text;
using Microsoft.Extensions.Configuration;
using QRCoder;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SafeBill.Application.Features.Receipts.DTOs;
using SafeBill.Application.Features.Receipts;

namespace SafeBill.Infrastructure.Receipts.Services;

public class ReceiptPdfService
{
    private const string MutedColor = "#766D42";
    private const string TextColor = "#585123";
    private const string LineColor = "#E3CB96";
    private const string SuccessColor = "#585123";
    private const string WarningColor = "#772F1A";
    private const string WarningTint = "#F9E9C9";
    private const string TrackColor = "#F2A65A";

    // QuestPDF 2026.9+ no longer uses system fonts, so only bundled fonts are safe.
    // Swap this for a mono font family once you deploy a font file with the app.
    private const string MonoFont = "Lato";
    private readonly string _publicBaseUrl;

    public ReceiptPdfService(IConfiguration configuration)
    {
        var configured = configuration["Frontend:PublicUrl"]?.Trim();
        _publicBaseUrl = string.IsNullOrWhiteSpace(configured)
            ? "https://safe-bill-3fey.vercel.app"
            : configured.TrimEnd('/');
    }

    public byte[] Generate(ReceiptResponse r)
    {
        var borderColor = string.IsNullOrWhiteSpace(r.BorderColor)
            ? "#F58549"
            : r.BorderColor;

        var isSettlement = string.Equals(r.Kind, "settlement", StringComparison.OrdinalIgnoreCase);
        var isPartial = !isSettlement && r.Amount < r.InvoiceAmount;
        var verifyUrl = BuildVerifyUrl(r);

        var doc = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(48);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(t => t.FontSize(11).FontColor(TextColor));

                page.Content()
                    .Border(2)
                    .BorderColor(borderColor)
                    .Padding(36)
                    .Column(col =>
                    {
                        RenderHeader(col, r, isSettlement, isPartial);
                        if (isPartial) RenderPartialBanner(col);
                        Divider(col);
                        RenderAmountHero(col, r, isSettlement, isPartial, verifyUrl);
                        Divider(col);
                        RenderDetails(col, r, isPartial);
                        RenderTransactions(col, r, isSettlement);
                        RenderNotes(col, r);
                        RenderFooter(col, r, isSettlement, isPartial, verifyUrl);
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
                    .FontSize(11)
                    .FontColor(MutedColor)
                    .LetterSpacing(0.05f);

                c.Item().Text(isSettlement
                        ? "Settlement Receipt"
                        : isPartial ? "Partial Payment Receipt" : "Payment Receipt")
                    .FontSize(27)
                    .SemiBold();
            });

            row.ConstantItem(180).Column(c =>
            {
                var logo = TryDecodeLogo(r.LogoDataUrl);
                if (logo is not null)
                {
                    c.Item().AlignRight().Height(54).Image(logo).FitArea();
                }

                c.Item().AlignRight().Text("Receipt no.")
                    .FontSize(11).FontColor(MutedColor);
                c.Item().AlignRight().Text(r.ReceiptNumber)
                    .FontFamily(MonoFont).FontSize(11);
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
            .FontSize(11).SemiBold()
            .FontColor(WarningColor).LetterSpacing(0.05f);
    }

    // ── Amount hero ──────────────────────────────────────────────────────
    private static void RenderAmountHero(
        ColumnDescriptor col,
        ReceiptResponse r,
        bool isSettlement,
        bool isPartial,
        string verifyUrl)
    {
        col.Item().Row(row =>
        {
            row.RelativeItem().Column(c =>
            {
                // Status banner — one of three
                if (isSettlement)
                {
                    c.Item().PaddingBottom(4).Text("PAID IN FULL")
                        .FontSize(11).SemiBold()
                        .FontColor(SuccessColor).LetterSpacing(0.1f);
                }

                c.Item().Text("Amount paid")
                    .FontSize(11).FontColor(MutedColor);

                c.Item().Text($"{r.Amount:N2} {r.Currency}")
                    .FontFamily(MonoFont).FontSize(32).SemiBold();

                // Optional payment breakdown, matching the on-screen receipt.
                if (!isSettlement
                    && r.ShowPaymentBreakdown != false
                    && r.RelayFee.HasValue
                    && r.NetAmount.HasValue)
                {
                    c.Item().PaddingTop(8)
                        .Text($"Relay fee: −{r.RelayFee.Value:N2} {r.Currency}")
                        .FontSize(11).FontColor(MutedColor);
                    c.Item().PaddingTop(2)
                        .Text($"Net received: {r.NetAmount.Value:N2} {r.Currency}")
                        .FontSize(11).SemiBold().FontColor(SuccessColor);
                }

                // Partial context line
                if (isPartial)
                {
                    var pct = r.InvoiceAmount > 0
                        ? (r.Amount / r.InvoiceAmount) * 100
                        : 0;
                    c.Item().PaddingTop(4)
                        .Text($"{r.Amount:N2} of {r.InvoiceAmount:N2} {r.Currency} invoice total ({pct:F0}%)")
                        .FontSize(11).FontColor(MutedColor);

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
                        .FontSize(11).SemiBold()
                        .FontColor(SuccessColor).LetterSpacing(0.1f);
                }
            });

            if (r.ShowQr != false)
            {
                row.ConstantItem(140).AlignRight().Column(c =>
                {
                    var qr = TryCreateQrPng(verifyUrl);
                    if (qr is null) return;

                    c.Item().AlignRight().Width(108).Height(108).Image(qr).FitArea();
                    c.Item().AlignRight().PaddingTop(4).Text("Scan to verify")
                        .FontSize(11).FontColor(MutedColor);
                });
            }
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
            if (r.ShowMemo != false && !string.IsNullOrWhiteSpace(r.Memo))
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
        if (r.ShowTransactionRefs == false) return;

        // Single transaction (payment receipt)
        if (!isSettlement && !string.IsNullOrWhiteSpace(r.TxHash))
        {
            col.Item().PaddingTop(12).Padding(10).Background("#FFF7E6").Column(c =>
            {
                c.Item().Text("Transaction")
                    .FontSize(11).FontColor(MutedColor);
                c.Item().Text(r.TxHash)
                    .FontFamily(MonoFont).FontSize(11);
            });
            return;
        }

        // Multiple transactions (settlement receipt)
        if (isSettlement && !string.IsNullOrWhiteSpace(r.PaymentTxHashes))
        {
            var hashes = TryParseTxHashes(r.PaymentTxHashes);
            if (hashes.Count == 0) return;

            col.Item().PaddingTop(12).Padding(10).Background("#FFF7E6").Column(c =>
            {
                c.Item().PaddingBottom(4).Text("Payments included in this settlement")
                    .FontSize(11).FontColor(MutedColor);

                foreach (var h in hashes)
                {
                    c.Item().Text(h)
                        .FontFamily(MonoFont).FontSize(11);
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
                .FontSize(11).FontColor(MutedColor);
            c.Item().PaddingTop(2).Text(r.Notes)
                .FontSize(11);
        });
    }

    // ── Footer ───────────────────────────────────────────────────────────
    private static void RenderFooter(
        ColumnDescriptor col,
        ReceiptResponse r,
        bool isSettlement,
        bool isPartial,
        string verifyUrl)
    {
        col.Item().PaddingTop(18).LineHorizontal(1).LineColor(LineColor);

        var footerDesign = ReceiptFooterDesigns.Normalize(r.FooterDesign);
        if (footerDesign != ReceiptFooterDesigns.None)
        {
            var svg = BuildFooterSvg(footerDesign, r.BorderColor);
            if (svg is not null)
                col.Item().PaddingTop(10).Height(28).Svg(svg).FitArea();
        }

        if (!string.IsNullOrWhiteSpace(r.FooterMessage))
            col.Item().PaddingTop(8).Text(r.FooterMessage)
                .FontSize(11).Italic();

        string footer;
        var invoiceShort = r.InvoiceId.ToString("N")[..8];

        if (isSettlement)
        {
            var txCount = TryParseTxHashes(r.PaymentTxHashes ?? "[]").Count;
            footer =
                $"This settlement receipt confirms that invoice #{invoiceShort} was paid in full — " +
                $"{r.Amount:N2} {r.Currency} received across {txCount} payment{(txCount == 1 ? "" : "s")}. " +
                $"Payment was received privately via Hinkal. " +
                $"Verify authenticity at {verifyUrl}.";
        }
        else if (isPartial)
        {
            footer =
                $"This receipt confirms a partial payment of {r.Amount:N2} {r.Currency} " +
                $"toward invoice #{invoiceShort} (total {r.InvoiceAmount:N2} {r.Currency}). " +
                $"This is a partial payment receipt: the invoice is not yet fully paid, " +
                $"and this receipt does not confirm full payment. " +
                $"Verify authenticity at {verifyUrl}.";
        }
        else
        {
            footer =
                $"This receipt confirms payment of invoice #{invoiceShort}. " +
                $"Payment was received privately via Hinkal. " +
                $"Verify authenticity at {verifyUrl}.";
        }

        col.Item().PaddingTop(10).Text(footer)
            .FontSize(11).FontColor(MutedColor);
    }

    // ── Helpers ──────────────────────────────────────────────────────────
    private string BuildVerifyUrl(ReceiptResponse r) =>
        $"{_publicBaseUrl}/verify/{Uri.EscapeDataString(r.ReceiptNumber)}";

    private static string? BuildFooterSvg(string design, string? accent)
    {
        var color = string.IsNullOrWhiteSpace(accent)
                    || accent.Length != 7
                    || accent[0] != '#'
                    || !accent.Skip(1).All(Uri.IsHexDigit)
            ? "#F58549"
            : accent;

        return design switch
        {
            ReceiptFooterDesigns.Wave => $"""
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 24">
                  <path d="M0 16C30 3 60 3 90 16S150 29 180 16S240 3 270 16S305 25 320 13" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" opacity=".9"/>
                  <path d="M0 21C35 9 70 9 105 21S175 33 210 21S275 9 320 20" fill="none" stroke="{color}" stroke-width="1.2" stroke-linecap="round" opacity=".4"/>
                </svg>
                """,
            ReceiptFooterDesigns.Arch => $"""
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 24">
                  <path d="M24 24C70 2 250 2 296 24" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" opacity=".9"/>
                  <path d="M96 24C121 9 199 9 224 24" fill="none" stroke="{color}" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>
                  <circle cx="160" cy="20" r="2.2" fill="{color}"/>
                </svg>
                """,
            ReceiptFooterDesigns.Dots => BuildDotsSvg(color),
            ReceiptFooterDesigns.Steps => $"""
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 24">
                  <path d="M0 22H32V17H64V12H96V7H128V2H192V7H224V12H256V17H288V22H320" fill="none" stroke="{color}" stroke-width="2" stroke-linejoin="round" opacity=".9"/>
                  <path d="M0 12H64V7H128V12H192V7H256V12H320" fill="none" stroke="{color}" stroke-width="1.2" stroke-linejoin="round" opacity=".4"/>
                </svg>
                """,
            ReceiptFooterDesigns.Hatch => BuildHatchSvg(color),
            _ => null,
        };
    }

    private static string BuildDotsSvg(string color)
    {
        var svg = new StringBuilder();
        svg.Append("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 24\">");

        for (var row = 0; row < 3; row++)
        {
            var y = 6 + row * 8;
            var radius = row == 1 ? 1.6 : 1.1;
            var opacity = row == 1 ? ".85" : row == 0 ? ".55" : ".28";
            var offset = row == 1 ? 16 : 8;

            for (var x = offset; x <= 320 - offset; x += 16)
            {
                svg.Append($"<circle cx=\"{x}\" cy=\"{y}\" r=\"{radius}\" fill=\"{color}\" opacity=\"{opacity}\"/>");
            }
        }

        svg.Append("</svg>");
        return svg.ToString();
    }

    private static string BuildHatchSvg(string color)
    {
        var svg = new StringBuilder();
        svg.Append("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 24\">");

        for (var x = -12; x < 332; x += 12)
        {
            var opacity = ((x + 12) / 12) % 3 == 0 ? ".7" : ".3";
            svg.Append($"<path d=\"M{x} 24L{x + 12} 0\" stroke=\"{color}\" stroke-width=\"1.2\" opacity=\"{opacity}\"/>");
        }

        svg.Append("</svg>");
        return svg.ToString();
    }

    private static byte[]? TryCreateQrPng(string value)
    {
        try
        {
            using var generator = new QRCodeGenerator();
            using var data = generator.CreateQrCode(
                value, QRCodeGenerator.ECCLevel.M);
            return new PngByteQRCode(data).GetGraphic(10);
        }
        catch
        {
            // A missing QR must not prevent the receipt itself from generating.
            return null;
        }
    }

    private static void Divider(ColumnDescriptor col)
    {
        col.Item().PaddingVertical(13).LineHorizontal(1).LineColor(LineColor);
    }

    private static void FieldRow(
        ColumnDescriptor col,
        string label,
        string value,
        bool mono = false,
        bool small = false)
    {
        col.Item().PaddingBottom(8).Row(row =>
        {
            row.ConstantItem(130).Text(label)
                .FontSize(11).FontColor(MutedColor);

            var text = row.RelativeItem().Text(value);
            if (mono) text.FontFamily(MonoFont);
            text.FontSize(small ? 9 : 11);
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
