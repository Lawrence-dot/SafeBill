using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Configuration;
using MimeKit;
using SafeBill.Application.Features.Authentication.Interfaces;

namespace SafeBill.Infrastructure.Identity.Services;

public class SmtpEmailService(
    IConfiguration configuration) : IEmailService
{
    public Task SendEmailAsync(
        string to,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default)
        => SendCoreAsync(to, subject, htmlBody, null, cancellationToken);

    public Task SendEmailAsync(
        string to,
        string subject,
        string htmlBody,
        EmailAttachment attachment,
        CancellationToken cancellationToken = default)
        => SendCoreAsync(to, subject, htmlBody, attachment, cancellationToken);

    private async Task SendCoreAsync(
        string to,
        string subject,
        string htmlBody,
        EmailAttachment? attachment,
        CancellationToken cancellationToken)
    {
        var host = configuration["Smtp:Host"]
            ?? throw new InvalidOperationException("SMTP host is missing.");

        var port = configuration.GetValue<int>("Smtp:Port");

        var username = configuration["Smtp:Username"]
            ?? throw new InvalidOperationException("SMTP username is missing.");

        var password = configuration["Smtp:Password"]
            ?? throw new InvalidOperationException("SMTP password is missing.");

        var fromEmail = configuration["Smtp:FromEmail"]
            ?? throw new InvalidOperationException("SMTP sender email is missing.");

        var fromName = configuration["Smtp:FromName"] ?? "SafeBill";

        var message = new MimeMessage();

        message.From.Add(new MailboxAddress(fromName, fromEmail));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = subject;

        var body = new BodyBuilder { HtmlBody = htmlBody };

        if (attachment is not null)
        {
            body.Attachments.Add(
                attachment.FileName,
                attachment.Content,
                ContentType.Parse(attachment.ContentType));
        }

        message.Body = body.ToMessageBody();

        using var client = new SmtpClient();

        client.CheckCertificateRevocation = false;

        await client.ConnectAsync(
            host,
            port,
            SecureSocketOptions.StartTls,
            cancellationToken);

        await client.AuthenticateAsync(
            username,
            password,
            cancellationToken);

        var sendRequest = new SmtpSendRequest(message);

        await client.SendAsync(
            sendRequest,
            cancellationToken);

        await client.DisconnectAsync(true, cancellationToken);
    }
}