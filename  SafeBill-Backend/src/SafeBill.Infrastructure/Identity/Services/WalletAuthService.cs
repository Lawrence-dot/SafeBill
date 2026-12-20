using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Nethereum.Util;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Identity.Services;

public class WalletAuthService : IWalletAuthService
{
    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IWalletSignatureVerifier _verifier;
    private readonly IAccessTokenService _accessTokenService;

    public WalletAuthService(
        AppDbContext db,
        UserManager<ApplicationUser> userManager,
        IWalletSignatureVerifier verifier,
        IAccessTokenService accessTokenService)
    {
        _db = db;
        _userManager = userManager;
        _verifier = verifier;
        _accessTokenService = accessTokenService;
    }

    public async Task<WalletNonceResponse> RequestNonceAsync(
        string address, CancellationToken ct = default)
    {
        address = Normalize(address);

        if (!AddressUtil.Current.IsValidEthereumAddressHexFormat(address))
            throw new InvalidOperationException("Invalid Ethereum address.");
            
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var now = DateTimeOffset.UtcNow;

        var entry = new WalletNonce
        {
            Address = address,
            Nonce = nonce,
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(5),
        };

        _db.WalletNonces.Add(entry);
        await _db.SaveChangesAsync(ct);

        return new WalletNonceResponse(BuildMessage(address, nonce), entry.ExpiresAt);
    }

    public async Task<WalletVerifyResponse> VerifyAsync(
        string address, string signature, CancellationToken ct = default)
    {
        address = Normalize(address);

        if (!AddressUtil.Current.IsValidEthereumAddressHexFormat(address))
            throw new InvalidOperationException("Invalid Ethereum address.");

        var nonceRow = await _db.WalletNonces
            .Where(n => n.Address == address
                        && n.UsedAt == null
                        && n.ExpiresAt > DateTimeOffset.UtcNow)
            .OrderByDescending(n => n.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (nonceRow is null)
            throw new UnauthorizedAccessException("No active sign-in request for this address.");

        var message = BuildMessage(address, nonceRow.Nonce);
        var recovered = _verifier.RecoverAddress(message, signature);

        if (recovered is null
            || !string.Equals(recovered, address, StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Signature does not match address.");
        }

        nonceRow.UsedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);

        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.WalletAddress == address, ct);

        if (user is null)
        {
            // Synthetic email keeps UserManager validation and
            // AccessTokenService (which requires non-null email) happy.
            // It never surfaces in the UI — the frontend shows the wallet
            // address from wagmi, not the UserResponse email.
            var syntheticEmail = $"{address}@wallet.safebill";

            user = new ApplicationUser
            {
                UserName = address,
                Email = syntheticEmail,
                WalletAddress = address,
                FullName = address,             // used in JWT "name" claim
                UserType = "business_owner",    // must be in AllowedUserTypes
                EmailConfirmed = true,
                Onboarded = true,
                CreatedAt = DateTime.UtcNow,
            };

            var createResult = await _userManager.CreateAsync(user);
            if (!createResult.Succeeded)
            {
                var errors = string.Join("; ",
                    createResult.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }
        }

        var roles = await _userManager.GetRolesAsync(user);

        var accessToken = _accessTokenService.GenerateToken(
            user.Id,
            user.Email ?? string.Empty,
            user.FullName,
            user.UserType,
            roles);

        return new WalletVerifyResponse(accessToken.Token, user.Id, address);
    }

    private static string Normalize(string address) => address.Trim().ToLowerInvariant();

    private static string BuildMessage(string address, string nonce) =>
        $"""
        SafeBill wants you to sign in with your Ethereum account:
        {address}

        Nonce: {nonce}
        """;
}