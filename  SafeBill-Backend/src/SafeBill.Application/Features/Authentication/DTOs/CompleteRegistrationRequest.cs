using System.ComponentModel.DataAnnotations;

namespace SafeBill.Application.Features.Authentication.DTOs;

public class CompleteRegistrationRequest
{
    [Required]
    public string RegistrationToken { get; set; } = string.Empty;

    [Required]
    public string FullName { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;

    [Required]
    public string ConfirmPassword { get; set; } = string.Empty;

    [Required]
    public string UserType { get; set; } = string.Empty;
}


public class CompleteRegistrationResponse
{
    public UserResponse User { get; set; } = new();

    public string AccessToken { get; set; } = string.Empty;
}