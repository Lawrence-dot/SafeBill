
using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using SafeBill.Application.Features.Invoices.DTOs;
using SafeBill.Application.Features.Invoices.Interfaces;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Invoices.Services;

public class InvoiceService(AppDbContext db) : IInvoiceService
{
    private const int ArcTestnetChainId = 5042002;
    private const int BnbChainId = 56;

    // ── List ────────────────────────────────────────────────────────────
    public async Task<IReadOnlyList<InvoiceResponse>> ListAsync(
        Guid userId,
        string? status,
        string? q,
        int take,
        int skip,
        bool includePayments = false,
        CancellationToken cancellationToken = default)
    {
        IQueryable<Invoice> query = db.Invoices.Where(i => i.UserId == userId);

        if (!string.IsNullOrWhiteSpace(status) &&
            Enum.TryParse<InvoiceStatus>(status, ignoreCase: true, out var parsed))
        {
            query = query.Where(i => i.Status == parsed);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var lowered = q.Trim().ToLowerInvariant();
            query = query.Where(i =>
                i.ClientRef.ToLower().Contains(lowered) ||
                i.Id.ToString().ToLower().Contains(lowered));
        }

        var rows = await query
            .OrderByDescending(i => i.CreatedAt)
            .Skip(Math.Max(skip, 0))
            .Take(Math.Clamp(take, 1, 200))
            .ToListAsync(cancellationToken);

        if (!includePayments || rows.Count == 0)
            return rows.Select(i => Map(i, null)).ToList();

        var invoiceIds = rows.Select(i => i.Id).ToList();

        var payments = await db.PaymentEvents
            .Where(p => invoiceIds.Contains(p.InvoiceId))
            .OrderByDescending(p => p.DetectedAt)
            .ToListAsync(cancellationToken);

        var paymentIds = payments.Select(p => p.Id).ToList();

        var receiptByPayment = await db.Receipts
            .Where(r => r.PaymentEventId != null
                     && paymentIds.Contains(r.PaymentEventId!.Value))
            .Select(r => new { PaymentEventId = r.PaymentEventId!.Value, r.Id })
            .ToDictionaryAsync(r => r.PaymentEventId, r => r.Id, cancellationToken);

        var byInvoice = payments
            .GroupBy(p => p.InvoiceId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<PaymentSummary>)g
                    .Select(p => new PaymentSummary(
                        p.Id,
                        p.Amount,
                        p.RelayFee,
                        p.TxHash,
                        p.BlockNumber,
                        p.DetectedAt,
                        receiptByPayment.TryGetValue(p.Id, out var rid) ? rid : null))
                    .ToList());

        return rows
            .Select(i => Map(i, byInvoice.TryGetValue(i.Id, out var ps) ? ps : null))
            .ToList();
    }

    // ── Get ─────────────────────────────────────────────────────────────
    public async Task<InvoiceResponse?> GetAsync(
        Guid userId,
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var invoice = await db.Invoices
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId, cancellationToken);

        if (invoice is null)
            return null;

        var payments = await db.PaymentEvents
            .Where(p => p.InvoiceId == invoice.Id)
            .OrderByDescending(p => p.DetectedAt)
            .ToListAsync(cancellationToken);

        var paymentIds = payments.Select(p => p.Id).ToList();

        var receiptByPayment = await db.Receipts
            .Where(r => r.PaymentEventId != null
                     && paymentIds.Contains(r.PaymentEventId!.Value))
            .Select(r => new { PaymentEventId = r.PaymentEventId!.Value, r.Id })
            .ToDictionaryAsync(r => r.PaymentEventId, r => r.Id, cancellationToken);

        var summaries = payments
            .Select(p => new PaymentSummary(
                p.Id,
                p.Amount,
                p.RelayFee,
                p.TxHash,
                p.BlockNumber,
                p.DetectedAt,
                receiptByPayment.TryGetValue(p.Id, out var rid) ? rid : null))
            .ToList();

        return Map(invoice, summaries);
    }

    // ── Recent payments (dashboard) ─────────────────────────────────────
    public async Task<IReadOnlyList<PaymentSummary>> ListRecentPaymentsAsync(
        Guid userId,
        int take,
        CancellationToken cancellationToken = default)
    {
        var query =
            from p in db.PaymentEvents
            join i in db.Invoices on p.InvoiceId equals i.Id
            where i.UserId == userId
            orderby p.DetectedAt descending
            select p;

        var rows = await query
            .Take(Math.Clamp(take, 1, 500))
            .ToListAsync(cancellationToken);

        if (rows.Count == 0)
            return Array.Empty<PaymentSummary>();

        var ids = rows.Select(p => p.Id).ToList();

        var receiptByPayment = await db.Receipts
            .Where(r => r.PaymentEventId != null
                     && ids.Contains(r.PaymentEventId!.Value))
            .Select(r => new { PaymentEventId = r.PaymentEventId!.Value, r.Id })
            .ToDictionaryAsync(r => r.PaymentEventId, r => r.Id, cancellationToken);

        return rows.Select(p => new PaymentSummary(
            p.Id,
            p.Amount,
            p.RelayFee,
            p.TxHash,
            p.BlockNumber,
            p.DetectedAt,
            receiptByPayment.TryGetValue(p.Id, out var rid) ? rid : null))
            .ToList();
    }

    // ── Create ──────────────────────────────────────────────────────────
    public async Task<InvoiceResponse> CreateAsync(
        Guid userId,
        CreateInvoiceRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.ClientRef))
            throw new ValidationException("Client name is required.");

        if (request.ClientRef.Length > 80)
            throw new ValidationException("Client name must be 80 characters or fewer.");

        var currency = request.Currency?.Trim().ToUpperInvariant();

        var supportedCombination =
            (request.ChainId == ArcTestnetChainId && currency == "USDC") ||
            (request.ChainId == BnbChainId && currency == "USDT");

        if (!supportedCombination)
        {
            throw new ValidationException(
                "Supported invoice networks are USDC on Arc Testnet and USDT (BSC-USD) on BNB Chain.");
        }

        if (request.Amount <= 0)
            throw new ValidationException("Amount must be greater than 0.");

        if (request.Memo is not null && request.Memo.Length > 140)
            throw new ValidationException("Memo must be 140 characters or fewer.");

        if (string.IsNullOrWhiteSpace(request.LinkId))
            throw new ValidationException("Payment link is required.");

        var linkId = request.LinkId.Trim().ToLowerInvariant();

        if (!linkId.StartsWith("0x") || linkId.Length != 42)
            throw new ValidationException("Payment link must be a valid 0x-prefixed address.");

        var linkTaken = await db.Invoices
            .AnyAsync(i => i.LinkId == linkId, cancellationToken);

        if (linkTaken)
            throw new ValidationException(
                "This payment link is already attached to another invoice.");

        var invoice = new Invoice
        {
            UserId = userId,
            ClientRef = request.ClientRef.Trim(),
            Currency = currency!,
            ChainId = request.ChainId,
            Amount = request.Amount,
            AmountPaid = 0m,
            Memo = string.IsNullOrWhiteSpace(request.Memo) ? null : request.Memo.Trim(),
            LinkId = linkId,
            Status = InvoiceStatus.Pending,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        db.Invoices.Add(invoice);
        await db.SaveChangesAsync(cancellationToken);

        return Map(invoice, null);
    }

    // ── Update ──────────────────────────────────────────────────────────
    public async Task<InvoiceResponse?> UpdateAsync(
        Guid userId,
        Guid id,
        UpdateInvoiceRequest request,
        CancellationToken cancellationToken = default)
    {
        var invoice = await db.Invoices
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId, cancellationToken);

        if (invoice is null)
            return null;

        if (request.ClientRef is not null)
        {
            if (string.IsNullOrWhiteSpace(request.ClientRef))
                throw new ValidationException("Client name cannot be empty.");

            if (request.ClientRef.Length > 80)
                throw new ValidationException("Client name must be 80 characters or fewer.");

            invoice.ClientRef = request.ClientRef.Trim();
        }

        if (request.Memo is not null)
        {
            if (request.Memo.Length > 140)
                throw new ValidationException("Memo must be 140 characters or fewer.");

            invoice.Memo = string.IsNullOrWhiteSpace(request.Memo)
                ? null
                : request.Memo.Trim();
        }

        await db.SaveChangesAsync(cancellationToken);

        return Map(invoice, null);
    }

    // ── Delete ──────────────────────────────────────────────────────────
    public async Task DeleteAsync(
        Guid userId,
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var invoice = await db.Invoices
            .FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId, cancellationToken);

        if (invoice is null)
            throw new ValidationException("Invoice not found.");

        if (invoice.Status != InvoiceStatus.Pending)
            throw new ValidationException(
                "Only pending invoices can be deleted. Once a payment has been received, " +
                "the invoice is part of your financial record.");

        db.Invoices.Remove(invoice);
        await db.SaveChangesAsync(cancellationToken);
    }

    // ── Map ─────────────────────────────────────────────────────────────
    private static InvoiceResponse Map(
        Invoice invoice,
        IReadOnlyList<PaymentSummary>? payments) => new(
            invoice.Id,
            invoice.ClientRef,
            invoice.Currency,
            invoice.ChainId,
            invoice.Amount,
            invoice.AmountPaid,
            invoice.Status.ToString().ToLowerInvariant(),
            invoice.LinkId,
            invoice.Memo,
            invoice.CreatedAt,
            invoice.PaidAt,
            payments);
}
