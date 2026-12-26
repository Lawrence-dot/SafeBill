using Microsoft.AspNetCore.Identity;

namespace SafeBill.Infrastructure.Identity;

public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;

    public string UserType { get; set; } = string.Empty;

    public List<string> Interests { get; set; } = [];

    public string Industry { get; set; } = string.Empty;

    public string Location { get; set; } = string.Empty;

    public string PrimaryGoal { get; set; } = string.Empty;

    public bool Onboarded { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? WalletAddress { get; set; }   
    public string? ReceiptBorderColor { get; set; }
    public string? ReceiptLogoDataUrl { get; set; }
    public string? ReceiptFooterDesign { get; set; }
    public string? ReceiptFooterMessage { get; set; }
    public bool ReceiptShowPaymentBreakdown { get; set; } = true;
    public bool ReceiptShowTransactionRefs { get; set; } = true;
    public bool ReceiptShowQr { get; set; } = true;
    public bool ReceiptShowMemo { get; set; } = true;
    public string? BusinessName { get; set; }
}