namespace SafeBill.Application.Features.Authentication.DTOs;

public class VerifyEmailResponse
{
    public string RegistrationToken { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;
}