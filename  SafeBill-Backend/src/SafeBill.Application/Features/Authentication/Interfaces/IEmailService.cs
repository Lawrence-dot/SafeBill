namespace SafeBill.Application.Features.Authentication.Interfaces;

public record EmailAttachment(
    string FileName,
    byte[] Content,
    string ContentType = "application/pdf");

public interface IEmailService
{
    Task SendEmailAsync(
        string to,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default);

    Task SendEmailAsync(
        string to,
        string subject,
        string htmlBody,
        EmailAttachment attachment,
        CancellationToken cancellationToken = default);
}