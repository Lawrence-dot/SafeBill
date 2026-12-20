namespace SafeBill.Application.Features.Authentication.DTOs;

public class LoginRequest
{
    public string Email { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;
}


public class LoginResponse
{
    public UserResponse User { get; set; } = new();

    public string AccessToken { get; set; } = string.Empty;
}