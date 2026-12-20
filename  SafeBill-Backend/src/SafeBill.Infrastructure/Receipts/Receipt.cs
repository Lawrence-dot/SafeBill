namespace SafeBill.Infrastructure.Receipts;

public enum ReceiptKind
{
    Payment,
    Settlement
}

public class Receipt
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InvoiceId { get; set; }
    public Guid? PaymentEventId { get; set; }        // nullable — null for settlement receipts
    public Guid UserId { get; set; }

    public ReceiptKind Kind { get; set; } = ReceiptKind.Payment;

    public string ReceiptNumber { get; set; } = default!;
    public string IssuerName { get; set; } = default!;
    public string ClientName { get; set; } = default!;
    public decimal Amount { get; set; }              // payment amount (payment) or invoice total (settlement)
    public decimal InvoiceAmount { get; set; }       // total invoice amount — for partial context
    public string Currency { get; set; } = default!;
    public DateTimeOffset PaidAt { get; set; }
    public string VaultAddress { get; set; } = default!;
    public string? TxHash { get; set; }              // single tx hash (payment receipts)
    public string? PaymentTxHashes { get; set; }     // JSON array of tx hashes (settlement receipts)
    public string? Memo { get; set; }
    public string? Notes { get; set; }
    public string? BorderColor { get; set; }         // copied from user profile at generation
    public string? LogoDataUrl { get; set; }         // copied from user profile at generation
    public string? ContentHash { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}