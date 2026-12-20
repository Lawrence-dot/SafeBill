
namespace SafeBill.Infrastructure.Identity;

public class EmailVerification
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Email { get; set; } = string.Empty;

    public string CodeHash { get; set; } = string.Empty;

    public DateTime ExpiresAtUtc { get; set; }

    public int Attempts { get; set; }

    public DateTime? VerifiedAtUtc { get; set; }

    public string? RegistrationTokenHash { get; set; }

    public DateTime? RegistrationTokenExpiresAtUtc { get; set; }

    public DateTime? ConsumedAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
