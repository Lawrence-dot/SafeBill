namespace SafeBill.Infrastructure.Identity;

public class WalletNonce
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Address { get; set; } = default!;   // lowercased
    public string Nonce { get; set; } = default!;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? UsedAt { get; set; }
}