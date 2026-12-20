namespace SafeBill.Application.Features.Receipts.DTOs;

public record ReceiptResponse(
    Guid Id,
    Guid InvoiceId,
    Guid? PaymentEventId,
    string Kind,                                  
    string ReceiptNumber,
    string IssuerName,
    string ClientName,
    decimal Amount,
    decimal InvoiceAmount,
    string Currency,
    DateTimeOffset PaidAt,
    string VaultAddress,
    string? TxHash,
    string? PaymentTxHashes,                      
    string? Memo,
    string? Notes,
    string? BorderColor,
    string? LogoDataUrl,
    string? ContentHash,
    DateTimeOffset CreatedAt,
    DateTimeOffset? UpdatedAt);