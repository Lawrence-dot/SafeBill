namespace SafeBill.Application.Features.Invoices.DTOs;

public record CreateInvoiceRequest(
    string ClientRef,
    string Currency,
    decimal Amount,
    string? Memo,
    string LinkId,
    int ChainId);