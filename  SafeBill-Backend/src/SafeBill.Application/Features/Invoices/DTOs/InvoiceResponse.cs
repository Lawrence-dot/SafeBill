namespace SafeBill.Application.Features.Invoices.DTOs;

public record PaymentSummary(
    Guid Id,
    decimal Amount,
    string TxHash,
    long BlockNumber,
    DateTimeOffset DetectedAt,
    Guid? ReceiptId);

public record InvoiceResponse(
    Guid Id,
    string ClientRef,
    string Currency,
    int ChainId,
    decimal Amount,
    decimal AmountPaid,
    string Status,
    string LinkId,
    string? Memo,
    DateTimeOffset CreatedAt,
    DateTimeOffset? PaidAt,
    IReadOnlyList<PaymentSummary>? Payments = null);