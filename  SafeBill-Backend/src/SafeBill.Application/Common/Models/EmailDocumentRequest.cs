using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Common.Models;

public sealed record EmailDocumentRequest(
    [property: Required]
    [property: EmailAddress]
    string ToEmail);
