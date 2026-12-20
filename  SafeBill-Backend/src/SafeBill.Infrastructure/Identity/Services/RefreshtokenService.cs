
using System.Data;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Identity.Services;

public class RefreshTokenService(
    AppDbContext context,
    IConfiguration configuration) : IRefreshTokenService
{
    private int ExpiryDays =>
        Math.Max(
            1,
            configuration.GetValue<int>(
                "JwtSettings:RefreshTokenExpiryDays", 30));

    public async Task<RefreshTokenResult> CreateAsync(
        Guid userId,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        var rawToken = GenerateToken();
        var now = DateTime.UtcNow;

        var refreshToken = new RefreshToken
        {
            UserId = userId,
            TokenHash = HashToken(rawToken),
            TokenFamily = Guid.NewGuid().ToString("N"),
            CreatedAtUtc = now,
            ExpiresAtUtc = now.AddDays(ExpiryDays),
            CreatedByIp = ipAddress
        };

        context.RefreshTokens.Add(refreshToken);
        await context.SaveChangesAsync(cancellationToken);

        return new RefreshTokenResult
        {
            UserId = userId,
            Token = rawToken,
            ExpiresAtUtc = refreshToken.ExpiresAtUtc
        };
    }

    public async Task<RefreshTokenResult?> RotateAsync(
        string token,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        await using var transaction =
            await context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

        var tokenHash = HashToken(token);

        var currentToken = await context.RefreshTokens
            .FirstOrDefaultAsync(
                x => x.TokenHash == tokenHash,
                cancellationToken);

        if (currentToken is null)
        {
            await transaction.CommitAsync(cancellationToken);
            return null;
        }

        var now = DateTime.UtcNow;

        // A previously rotated token has been reused.
        // Revoke the remaining active tokens in its family.
        if (currentToken.RevokedAtUtc.HasValue)
        {
            if (currentToken.ReplacedByTokenId.HasValue)
            {
                var familyTokens = await context.RefreshTokens
                    .Where(x =>
                        x.TokenFamily == currentToken.TokenFamily &&
                        x.RevokedAtUtc == null)
                    .ToListAsync(cancellationToken);

                foreach (var familyToken in familyTokens)
                {
                    familyToken.RevokedAtUtc = now;
                    familyToken.RevokedByIp = ipAddress;
                }

                await context.SaveChangesAsync(cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
            return null;
        }

        if (currentToken.ExpiresAtUtc <= now)
        {
            currentToken.RevokedAtUtc = now;
            currentToken.RevokedByIp = ipAddress;

            await context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return null;
        }

        var newRawToken = GenerateToken();

        var replacement = new RefreshToken
        {
            UserId = currentToken.UserId,
            TokenHash = HashToken(newRawToken),
            TokenFamily = currentToken.TokenFamily,
            CreatedAtUtc = now,
            ExpiresAtUtc = now.AddDays(ExpiryDays),
            CreatedByIp = ipAddress
        };

        currentToken.RevokedAtUtc = now;
        currentToken.RevokedByIp = ipAddress;
        currentToken.ReplacedByTokenId = replacement.Id;

        context.RefreshTokens.Add(replacement);

        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return new RefreshTokenResult
        {
            UserId = replacement.UserId,
            Token = newRawToken,
            ExpiresAtUtc = replacement.ExpiresAtUtc
        };
    }

    public async Task RevokeAsync(
        string token,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(token))
            return;

        await using var transaction =
            await context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

        var tokenHash = HashToken(token);

        var currentToken = await context.RefreshTokens
            .FirstOrDefaultAsync(
                x => x.TokenHash == tokenHash,
                cancellationToken);

        if (currentToken is null)
        {
            await transaction.CommitAsync(cancellationToken);
            return;
        }

        var familyTokens = await context.RefreshTokens
            .Where(x =>
                x.TokenFamily == currentToken.TokenFamily &&
                x.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        var now = DateTime.UtcNow;

        foreach (var familyToken in familyTokens)
        {
            familyToken.RevokedAtUtc = now;
            familyToken.RevokedByIp = ipAddress;
        }

        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private static string GenerateToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(64);

        return Convert.ToBase64String(bytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
    }

    private static string HashToken(string token)
    {
        var hash = SHA256.HashData(
            Encoding.UTF8.GetBytes(token));

        return Convert.ToHexString(hash);
    }
}
