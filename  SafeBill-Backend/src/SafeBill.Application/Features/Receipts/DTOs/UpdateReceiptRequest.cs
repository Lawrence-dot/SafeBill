namespace SafeBill.Application.Features.Receipts.DTOs;

public record UpdateReceiptRequest(
    string? IssuerName,
    string? Notes,
    string? BorderColor,
    string? LogoDataUrl);