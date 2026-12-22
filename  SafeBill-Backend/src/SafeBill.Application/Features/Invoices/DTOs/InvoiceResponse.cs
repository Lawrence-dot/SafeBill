namespace SafeBill.Application.Features.Invoices.DTOs;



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