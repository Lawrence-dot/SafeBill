namespace SafeBill.Infrastructure.Transactions;

public enum WithdrawalStatus
{
    Authorized,
    Pending,
    Completed,
    Failed
}

public class Withdrawal
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid UserId { get; set; }

    // Amount deducted from the user's private balance.
    public decimal GrossAmount { get; set; }

    public decimal RelayFee { get; set; }

    // Amount received by the recipient.
    public decimal NetAmount { get; set; }

    public string Currency { get; set; } = "USDC";

    public string RecipientAddress { get; set; } = default!;

    public int ChainId { get; set; }

    public string? TransactionHash { get; set; }

    public WithdrawalStatus Status { get; set; } =
        WithdrawalStatus.Authorized;

    public DateTimeOffset CreatedAt { get; set; } =
        DateTimeOffset.UtcNow;

    public DateTimeOffset? SubmittedAt { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }

    public DateTimeOffset? FailedAt { get; set; }
}
