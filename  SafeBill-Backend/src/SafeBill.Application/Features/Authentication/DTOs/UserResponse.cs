namespace SafeBill.Application.Features.Authentication.DTOs;

public record UserResponse
{
    public Guid Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string UserType { get; init; } = string.Empty;
    public List<string> Interests { get; init; } = new();
    public string? Industry { get; init; }
    public string? Location { get; init; }
    public string? PrimaryGoal { get; init; }
    public bool Onboarded { get; init; }
    public DateTime CreatedAt { get; init; }
    public string? ReceiptBorderColor { get; init; }
    public string? ReceiptLogoDataUrl { get; init; }
    public string? ReceiptFooterDesign { get; init; }
    public string? ReceiptFooterMessage { get; init; }
    public bool ReceiptShowPaymentBreakdown { get; init; } = true;
    public bool ReceiptShowTransactionRefs { get; init; } = true;
    public bool ReceiptShowQr { get; init; } = true;
    public bool ReceiptShowMemo { get; init; } = true;
    public string? BusinessName { get; init; }
    public string? WalletAddress { get; init; }
}
