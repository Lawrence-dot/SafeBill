namespace SafeBill.Infrastructure.Payments;

public class PaymentEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InvoiceId { get; set; }
    public string TxHash { get; set; } = default!;
    public long BlockNumber { get; set; }
    public decimal Amount { get; set; }      
    public DateTimeOffset DetectedAt { get; set; }
}