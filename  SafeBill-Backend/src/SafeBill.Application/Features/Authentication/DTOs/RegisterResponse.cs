namespace SafeBill.Application.Features.Authentication.DTOs;

public class RegisterResponse
{
    public Guid UserId { get; set; }

    public string Email { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;
}