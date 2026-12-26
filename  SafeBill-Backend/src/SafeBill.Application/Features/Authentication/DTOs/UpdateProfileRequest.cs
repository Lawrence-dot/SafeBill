namespace SafeBill.Application.Features.Authentication.DTOs;

public record UpdateProfileRequest(
    string? FullName,
    List<string>? Interests,
    string? Industry,
    string? Location,
    string? PrimaryGoal,
    bool? Onboarded,
    string? ReceiptBorderColor,
    string? ReceiptLogoDataUrl,
    string? BusinessName = null,
    string? ReceiptFooterDesign = null,
    string? ReceiptFooterMessage = null,
    bool? ReceiptShowPaymentBreakdown = null,
    bool? ReceiptShowTransactionRefs = null,
    bool? ReceiptShowQr = null,
    bool? ReceiptShowMemo = null);
