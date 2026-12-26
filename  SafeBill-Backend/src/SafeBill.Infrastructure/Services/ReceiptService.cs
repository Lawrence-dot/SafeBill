
using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using SafeBill.Application.Features.Receipts;
using SafeBill.Application.Features.Receipts.DTOs;
using SafeBill.Application.Features.Receipts.Interfaces;
using SafeBill.Infrastructure.Invoices;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Receipts.Services;

public class ReceiptService(AppDbContext db) : IReceiptService
{
    private static readonly Regex HexColorRegex =
        new("^#[0-9A-Fa-f]{6}$", RegexOptions.Compiled);

    // List / Get
    public async Task<IReadOnlyList<ReceiptResponse>> ListAsync(
        Guid userId, CancellationToken ct = default)
    {
        var rows = await db.Receipts
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        return rows.Select(Map).ToList();
    }

    public async Task<ReceiptResponse?> GetAsync(
        Guid userId, Guid id, CancellationToken ct = default)
    {
        var r = await db.Receipts
            .FirstOrDefaultAsync(r => r.Id == id && r.UserId == userId, ct);

        return r is null ? null : Map(r);
    }

    public async Task<ReceiptResponse?> GetByInvoiceAsync(
        Guid userId, Guid invoiceId, CancellationToken ct = default)
    {
        var r = await db.Receipts
            .Where(r => r.InvoiceId == invoiceId
                     && r.UserId == userId
                     && r.Kind == ReceiptKind.Payment)
            .OrderByDescending(r => r.CreatedAt)
            .FirstOrDefaultAsync(ct);

        return r is null ? null : Map(r);
    }

    public async Task<ReceiptResponse?> GetSettlementByInvoiceAsync(
        Guid userId, Guid invoiceId, CancellationToken ct = default)
    {
        var r = await db.Receipts
            .FirstOrDefaultAsync(r => r.InvoiceId == invoiceId
                                   && r.UserId == userId
                                   && r.Kind == ReceiptKind.Settlement, ct);

        return r is null ? null : Map(r);
    }

    public async Task<ReceiptResponse?> GetPublicByNumberAsync(
        string receiptNumber, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(receiptNumber))
            return null;

        var r = await db.Receipts
            .FirstOrDefaultAsync(
                r => r.ReceiptNumber == receiptNumber.Trim(), ct);

        return r is null ? null : Map(r);
    }

    // Generate payment receipt
    public async Task<ReceiptResponse> GenerateAsync(
        Guid userId, GenerateReceiptRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.IssuerName))
            throw new ValidationException("Issuer name is required.");

        if (request.IssuerName.Length > 100)
            throw new ValidationException(
                "Issuer name must be 100 characters or fewer.");

        if (request.Notes is not null && request.Notes.Length > 500)
            throw new ValidationException(
                "Notes must be 500 characters or fewer.");

        var payment = await db.PaymentEvents
            .FirstOrDefaultAsync(p => p.Id == request.PaymentEventId, ct)
            ?? throw new ValidationException("Payment not found.");

        var invoice = await db.Invoices
            .FirstOrDefaultAsync(
                i => i.Id == payment.InvoiceId && i.UserId == userId, ct)
            ?? throw new ValidationException("Invoice not found.");

        var user = await db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct);

        var existing = await db.Receipts
            .FirstOrDefaultAsync(r => r.PaymentEventId == payment.Id, ct);

        var grossAmount = payment.Amount + payment.RelayFee;
        var netAmount = payment.Amount;

        if (existing is not null)
        {
            existing.IssuerName = request.IssuerName.Trim();
            existing.Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim();

            // Refresh payment breakdown for existing receipts.
            existing.Amount = grossAmount;
            existing.RelayFee = payment.RelayFee;
            existing.NetAmount = netAmount;

            existing.ContentHash = ComputeHash(existing);
            existing.UpdatedAt = DateTimeOffset.UtcNow;

            await db.SaveChangesAsync(ct);
            return Map(existing);
        }

        var receipt = new Receipt
        {
            InvoiceId = invoice.Id,
            PaymentEventId = payment.Id,
            UserId = userId,
            Kind = ReceiptKind.Payment,
            ReceiptNumber = GenerateReceiptNumber(payment.Id, "P"),
            IssuerName = request.IssuerName.Trim(),
            ClientName = invoice.ClientRef,

            Amount = grossAmount,
            RelayFee = payment.RelayFee,
            NetAmount = netAmount,

            InvoiceAmount = invoice.Amount,
            Currency = invoice.Currency,
            PaidAt = payment.DetectedAt,
            VaultAddress = invoice.LinkId,
            TxHash = payment.TxHash,
            PaymentTxHashes = null,
            Memo = invoice.Memo,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim(),
            BorderColor = user?.ReceiptBorderColor,
            LogoDataUrl = user?.ReceiptLogoDataUrl,
            FooterDesign = ReceiptFooterDesigns.Normalize(user?.ReceiptFooterDesign),
            FooterMessage = user?.ReceiptFooterMessage,
            ShowPaymentBreakdown = user?.ReceiptShowPaymentBreakdown ?? true,
            ShowTransactionRefs = user?.ReceiptShowTransactionRefs ?? true,
            ShowQr = user?.ReceiptShowQr ?? true,
            ShowMemo = user?.ReceiptShowMemo ?? true,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        receipt.ContentHash = ComputeHash(receipt);

        db.Receipts.Add(receipt);
        await db.SaveChangesAsync(ct);

        return Map(receipt);
    }

    // Generate settlement receipt
    public async Task<ReceiptResponse> GenerateSettlementAsync(
        Guid userId, Guid invoiceId,
        GenerateSettlementReceiptRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.IssuerName))
            throw new ValidationException("Issuer name is required.");

        if (request.IssuerName.Length > 100)
            throw new ValidationException(
                "Issuer name must be 100 characters or fewer.");

        if (request.Notes is not null && request.Notes.Length > 500)
            throw new ValidationException(
                "Notes must be 500 characters or fewer.");

        var invoice = await db.Invoices
            .FirstOrDefaultAsync(
                i => i.Id == invoiceId && i.UserId == userId, ct)
            ?? throw new ValidationException("Invoice not found.");

        if (invoice.Status != InvoiceStatus.Paid)
            throw new ValidationException(
                "A settlement receipt can only be generated when the invoice is fully paid.");

        var user = await db.Users
            .FirstOrDefaultAsync(u => u.Id == userId, ct);

        var existing = await db.Receipts
            .FirstOrDefaultAsync(r => r.InvoiceId == invoiceId
                                   && r.Kind == ReceiptKind.Settlement, ct);

        if (existing is not null)
        {
            existing.IssuerName = request.IssuerName.Trim();
            existing.Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim();

            existing.ContentHash = ComputeHash(existing);
            existing.UpdatedAt = DateTimeOffset.UtcNow;

            await db.SaveChangesAsync(ct);
            return Map(existing);
        }

        var payments = await db.PaymentEvents
            .Where(p => p.InvoiceId == invoiceId)
            .OrderBy(p => p.DetectedAt)
            .ToListAsync(ct);

        var txHashes = payments.Select(p => p.TxHash).ToList();
        var txHashesJson =
            System.Text.Json.JsonSerializer.Serialize(txHashes);

        var receipt = new Receipt
        {
            InvoiceId = invoice.Id,
            PaymentEventId = null,
            UserId = userId,
            Kind = ReceiptKind.Settlement,
            ReceiptNumber = GenerateReceiptNumber(invoice.Id, "S"),
            IssuerName = request.IssuerName.Trim(),
            ClientName = invoice.ClientRef,

            Amount = invoice.Amount,
            RelayFee = null,
            NetAmount = null,

            InvoiceAmount = invoice.Amount,
            Currency = invoice.Currency,
            PaidAt = invoice.PaidAt ?? DateTimeOffset.UtcNow,
            VaultAddress = invoice.LinkId,
            TxHash = null,
            PaymentTxHashes = txHashesJson,
            Memo = invoice.Memo,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim(),
            BorderColor = user?.ReceiptBorderColor,
            LogoDataUrl = user?.ReceiptLogoDataUrl,
            FooterDesign = ReceiptFooterDesigns.Normalize(user?.ReceiptFooterDesign),
            FooterMessage = user?.ReceiptFooterMessage,
            ShowPaymentBreakdown = user?.ReceiptShowPaymentBreakdown ?? true,
            ShowTransactionRefs = user?.ReceiptShowTransactionRefs ?? true,
            ShowQr = user?.ReceiptShowQr ?? true,
            ShowMemo = user?.ReceiptShowMemo ?? true,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        receipt.ContentHash = ComputeHash(receipt);

        db.Receipts.Add(receipt);
        await db.SaveChangesAsync(ct);

        return Map(receipt);
    }

    // Update
    public async Task<ReceiptResponse?> UpdateAsync(
        Guid userId, Guid id, UpdateReceiptRequest request,
        CancellationToken ct = default)
    {
        var r = await db.Receipts
            .FirstOrDefaultAsync(
                r => r.Id == id && r.UserId == userId, ct);

        if (r is null)
            return null;

        if (request.IssuerName is not null)
        {
            if (string.IsNullOrWhiteSpace(request.IssuerName))
                throw new ValidationException(
                    "Issuer name cannot be empty.");

            if (request.IssuerName.Length > 100)
                throw new ValidationException(
                    "Issuer name must be 100 characters or fewer.");

            r.IssuerName = request.IssuerName.Trim();
        }

        if (request.Notes is not null)
        {
            if (request.Notes.Length > 500)
                throw new ValidationException(
                    "Notes must be 500 characters or fewer.");

            r.Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? null
                : request.Notes.Trim();
        }

        r.ContentHash = ComputeHash(r);
        r.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return Map(r);
    }

    // Delete
    public Task DeleteAsync(
        Guid userId, Guid id, CancellationToken ct = default)
        => throw new ValidationException("Receipts cannot be deleted.");

    // Helpers
    private static string GenerateReceiptNumber(
        Guid id, string kindPrefix)
    {
        var prefix = id.ToString("N")[..6].ToUpperInvariant();
        var suffix =
            Convert.ToHexString(RandomNumberGenerator.GetBytes(3));

        return $"SB-{kindPrefix}-{prefix}-{suffix}";
    }

    private static string ComputeHash(Receipt r)
    {
        var canonical =
            $"{r.ReceiptNumber}|{r.Kind}|{r.PaymentEventId}|{r.InvoiceId}|" +
            $"{r.Amount:F2}|{r.RelayFee?.ToString("F2") ?? "null"}|" +
            $"{r.NetAmount?.ToString("F2") ?? "null"}|" +
            $"{r.InvoiceAmount:F2}|{r.Currency}|" +
            $"{r.PaidAt:O}|{r.VaultAddress}|{r.TxHash}|{r.PaymentTxHashes}|" +
            $"{r.IssuerName}|{r.ClientName}|{r.BorderColor}";

        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));

        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static ReceiptResponse Map(Receipt r) => new(
        r.Id,
        r.InvoiceId,
        r.PaymentEventId,
        r.Kind.ToString().ToLowerInvariant(),
        r.ReceiptNumber,
        r.IssuerName,
        r.ClientName,
        r.Amount,
        r.RelayFee,
        r.NetAmount,
        r.InvoiceAmount,
        r.Currency,
        r.PaidAt,
        r.VaultAddress,
        r.TxHash,
        r.PaymentTxHashes,
        r.Memo,
        r.Notes,
        r.BorderColor,
        r.LogoDataUrl,
        r.ContentHash,
        r.CreatedAt,
        r.UpdatedAt,
        r.FooterDesign,
        r.FooterMessage,
        r.ShowPaymentBreakdown,
        r.ShowTransactionRefs,
        r.ShowQr,
        r.ShowMemo);
}
