namespace SafeBill.Application.Features.Receipts.DTOs;

public record GenerateSettlementReceiptRequest(
    string IssuerName,
    string? Notes);