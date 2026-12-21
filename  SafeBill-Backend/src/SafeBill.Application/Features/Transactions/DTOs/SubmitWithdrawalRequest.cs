using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Features.Transactions.DTOs;

public class SubmitWithdrawalRequest
{
    [Required]
    [RegularExpression(
        @"^0x[a-fA-F0-9]{64}$",
        ErrorMessage = "Invalid transaction hash.")]
    public string TransactionHash { get; set; } = string.Empty;
}