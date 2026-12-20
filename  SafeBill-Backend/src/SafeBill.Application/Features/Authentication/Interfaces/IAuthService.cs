
using SafeBill.Application.Features.Authentication.DTOs;

namespace SafeBill.Application.Features.Authentication.Interfaces;

public interface IAuthService
{
    Task RequestVerificationAsync(
        RequestVerificationRequest request,
        CancellationToken cancellationToken = default);

    Task<VerifyEmailResponse> VerifyEmailAsync(
        VerifyEmailRequest request,
        CancellationToken cancellationToken = default);

    Task<(
        CompleteRegistrationResponse Response,
        RefreshTokenResult RefreshToken)> CompleteRegistrationAsync(
        CompleteRegistrationRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<(LoginResponse Response, RefreshTokenResult RefreshToken)> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<(LoginResponse Response, RefreshTokenResult RefreshToken)?> RefreshAsync(
        string refreshToken,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task LogoutAsync(
    string refreshToken,
    string? ipAddress,
    CancellationToken cancellationToken = default);

    Task<UserResponse?> GetCurrentUserAsync(
    Guid userId,
    CancellationToken cancellationToken = default);

    Task<UserResponse?> UpdateProfileAsync(
    Guid userId,
    UpdateProfileRequest request,
    CancellationToken cancellationToken = default);

    Task ForgotPasswordAsync(
    ForgotPasswordRequest request,
    CancellationToken cancellationToken = default);

Task ResetPasswordAsync(
    ResetPasswordRequest request,
    CancellationToken cancellationToken = default);
}
