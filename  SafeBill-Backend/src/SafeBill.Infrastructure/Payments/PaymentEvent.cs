
namespace SafeBill.Infrastructure.Payments;

public class PaymentEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid InvoiceId { get; set; }

    // Hinkal settlement transaction hash
    public string TxHash { get; set; } = default!;

    public long LogIndex { get; set; }

    public long BlockNumber { get; set; }

    public int ChainId { get; set; }

    public string VaultAddress { get; set; } = default!;

    public string TokenAddress { get; set; } = default!;

    // Net amount credited to the Hinkal private balance
    public decimal Amount { get; set; }

    // Hinkal relayer fee
    public decimal RelayFee { get; set; }

    public DateTimeOffset DetectedAt { get; set; }
}
