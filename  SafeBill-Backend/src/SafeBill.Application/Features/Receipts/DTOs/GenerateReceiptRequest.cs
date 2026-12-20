namespace SafeBill.Application.Features.Receipts.DTOs;

public record GenerateReceiptRequest(
    Guid PaymentEventId,
    string IssuerName,
    string? Notes);