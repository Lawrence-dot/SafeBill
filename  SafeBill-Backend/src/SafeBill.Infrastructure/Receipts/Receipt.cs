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
    public Guid? PaymentEventId { get; set; }
    public Guid UserId { get; set; }

    public ReceiptKind Kind { get; set; } = ReceiptKind.Payment;

    public string ReceiptNumber { get; set; } = default!;
    public string IssuerName { get; set; } = default!;
    public string ClientName { get; set; } = default!;

    public decimal Amount { get; set; }          // Gross payment or invoice total
    public decimal? RelayFee { get; set; }       // Hinkal fee for payment receipts
    public decimal? NetAmount { get; set; }      // Amount credited after fee

    public decimal InvoiceAmount { get; set; }
    public string Currency { get; set; } = default!;
    public DateTimeOffset PaidAt { get; set; }

    public string VaultAddress { get; set; } = default!;
    public string? TxHash { get; set; }
    public string? PaymentTxHashes { get; set; }

    public string? Memo { get; set; }
    public string? Notes { get; set; }
    public string? BorderColor { get; set; }
    public string? LogoDataUrl { get; set; }
    public string? FooterDesign { get; set; }
    public string? FooterMessage { get; set; }
    public bool? ShowPaymentBreakdown { get; set; }
    public bool? ShowTransactionRefs { get; set; }
    public bool? ShowQr { get; set; }
    public bool? ShowMemo { get; set; }
    public string? ContentHash { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}