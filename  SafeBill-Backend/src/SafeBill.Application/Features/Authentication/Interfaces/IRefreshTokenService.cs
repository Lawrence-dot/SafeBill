using SafeBill.Application.Features.Authentication.DTOs;

namespace SafeBill.Application.Features.Authentication.Interfaces;

public interface IRefreshTokenService
{
    Task<RefreshTokenResult> CreateAsync(
        Guid userId,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<RefreshTokenResult?> RotateAsync(
        string token,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task RevokeAsync(
        string token,
        string? ipAddress,
        CancellationToken cancellationToken = default);
}