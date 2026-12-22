
namespace SafeBill.Infrastructure.Invoices;

public enum InvoiceStatus
{
    Pending,
    PartiallyPaid,
    Paid,
    Expired
}

public class Invoice
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public string ClientRef { get; set; } = default!;
    public string Currency { get; set; } = default!;
    public int ChainId { get; set; }
    public decimal Amount { get; set; }
    public decimal AmountPaid { get; set; }
    public string? Memo { get; set; }
    public string LinkId { get; set; } = default!;
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Pending;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
}
