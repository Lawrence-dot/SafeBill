namespace SafeBill.Application.Features.Invoices.DTOs;

public record UpdateInvoiceRequest(
    string? ClientRef,
    string? Memo);

