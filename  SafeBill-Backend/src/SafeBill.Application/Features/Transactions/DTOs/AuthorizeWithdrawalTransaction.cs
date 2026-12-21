
using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Features.Transactions.DTOs;

public class AuthorizeWithdrawalRequest
{
    [Required]
    [RegularExpression(@"^\d{6}$")]
    public string Pin { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.000001", "999999999")]
    public decimal GrossAmount { get; set; }

    [Range(typeof(decimal), "0", "999999999")]
    public decimal FeeAmount { get; set; }

    [Range(typeof(decimal), "0.000001", "999999999")]
    public decimal NetAmount { get; set; }

    [Required]
    [RegularExpression(@"^0x[a-fA-F0-9]{40}$")]
    public string RecipientAddress { get; set; } = string.Empty;

    [Range(1, int.MaxValue)]
    public int ChainId { get; set; }

    [Required]
    [RegularExpression(
        @"^(USDC|USDT)$",
        ErrorMessage = "Currency must be USDC or USDT.")]
    public string Currency { get; set; } = "USDC";
}
