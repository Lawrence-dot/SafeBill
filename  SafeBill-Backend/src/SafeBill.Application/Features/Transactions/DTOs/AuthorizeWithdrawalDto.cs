
namespace SafeBill.Application.Features.Transactions.DTOs;

public class AuthorizedWithdrawalDto
{
    public Guid Id { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal FeeAmount { get; set; }

    public decimal NetAmount { get; set; }

    public string Currency { get; set; } = "USDC";

    public string RecipientAddress { get; set; } = string.Empty;

    public int ChainId { get; set; }

    public string Status { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }
}
