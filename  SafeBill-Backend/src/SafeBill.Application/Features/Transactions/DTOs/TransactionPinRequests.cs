using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Features.Transactions.DTOs;

public class SetTransactionPinRequest
{
    [Required]
    [RegularExpression(@"^\d{6}$",
        ErrorMessage = "Transaction PIN must be exactly 6 digits.")]
    public string Pin { get; set; } = string.Empty;
}

public class ChangeTransactionPinRequest
{
    [Required]
    [RegularExpression(@"^\d{6}$",
        ErrorMessage = "Current PIN must be exactly 6 digits.")]
    public string CurrentPin { get; set; } = string.Empty;

    [Required]
    [RegularExpression(@"^\d{6}$",
        ErrorMessage = "New PIN must be exactly 6 digits.")]
    public string NewPin { get; set; } = string.Empty;
}

public class VerifyTransactionPinRequest
{
    [Required]
    [RegularExpression(@"^\d{6}$",
        ErrorMessage = "Transaction PIN must be exactly 6 digits.")]
    public string Pin { get; set; } = string.Empty;
}