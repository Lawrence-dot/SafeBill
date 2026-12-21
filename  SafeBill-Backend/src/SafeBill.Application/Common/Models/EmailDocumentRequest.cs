using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Common.Models;

public sealed class EmailDocumentRequest
{
    [Required(ErrorMessage = "Recipient email is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    public string ToEmail { get; init; } = string.Empty;
}