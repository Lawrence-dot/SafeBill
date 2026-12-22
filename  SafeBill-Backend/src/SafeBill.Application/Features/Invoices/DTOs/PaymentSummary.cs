namespace SafeBill.Application.Features.Invoices.DTOs;

public record PaymentSummary(
    Guid Id,
    decimal Amount,
    decimal RelayFee,
    string TxHash,
    long BlockNumber,
    DateTimeOffset DetectedAt,
    Guid? ReceiptId);