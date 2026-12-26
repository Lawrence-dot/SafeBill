using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Application.Features.Receipts;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Identity.Services;

public class AuthService(
    UserManager<ApplicationUser> userManager,
    AppDbContext context,
    IEmailService emailService,
    IConfiguration configuration,
    IAccessTokenService accessTokenService,
    IRefreshTokenService refreshTokenService) : IAuthService
{
    private const int OtpExpiryMinutes = 10;
    private const int RegistrationTokenExpiryMinutes = 10;
    private const int MaxAttempts = 5;
    private const int ResendCooldownSeconds = 60;

    private static readonly string[] AllowedUserTypes =
    [
        "student",
        "business_owner",
        "tech_beginner"
    ];

    private static readonly Regex HexColorRegex =
        new("^#[0-9A-Fa-f]{6}$", RegexOptions.Compiled);

    // ── Email verification (unchanged) ──────────────────────────────────

    public async Task RequestVerificationAsync(
        RequestVerificationRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.Email))
            throw new ValidationException("Email is required.");

        var email = request.Email.Trim().ToLowerInvariant();

        if (await userManager.FindByEmailAsync(email) is not null)
            throw new ValidationException(
                "An account with this email already exists.");

        var now = DateTime.UtcNow;

        var latestVerification = await context.EmailVerifications
            .Where(x => x.Email == email && x.ConsumedAtUtc == null)
            .OrderByDescending(x => x.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (latestVerification?.VerifiedAtUtc is not null &&
            latestVerification.RegistrationTokenExpiresAtUtc > now)
        {
            throw new ValidationException(
                "Email already verified. Complete your registration.");
        }

        if (latestVerification is not null &&
            latestVerification.CreatedAtUtc.AddSeconds(
                ResendCooldownSeconds) > now)
        {
            throw new ValidationException(
                "Please wait before requesting another verification code.");
        }

        var code = GenerateOtp();

        var verification = new EmailVerification
        {
            Email = email,
            CodeHash = HashOtp(email, code),
            ExpiresAtUtc = now.AddMinutes(OtpExpiryMinutes),
            CreatedAtUtc = now
        };

        context.EmailVerifications.Add(verification);
        await context.SaveChangesAsync(cancellationToken);

        var safeEmail = HtmlEncoder.Default.Encode(email);

        var htmlBody = $"""
            <h2>Verify your SafeBill email</h2>
            <p>We received a request to verify {safeEmail}.</p>
            <p>Your verification code is:</p>
            <h1 style="letter-spacing: 8px;">{code}</h1>
            <p>This code expires in 10 minutes.</p>
            <p>If you did not request this, you can ignore this email.</p>
            """;

        await emailService.SendEmailAsync(
            email,
            "Your SafeBill verification code",
            htmlBody,
            cancellationToken);
    }

    public async Task<VerifyEmailResponse> VerifyEmailAsync(
        VerifyEmailRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Code))
        {
            throw new ValidationException(
                "Email and verification code are required.");
        }

        if (request.Code.Length != 6 ||
            !request.Code.All(c => c >= '0' && c <= '9'))
        {
            throw new ValidationException("Invalid verification code.");
        }

        var email = request.Email.Trim().ToLowerInvariant();

        if (await userManager.FindByEmailAsync(email) is not null)
            throw new ValidationException("This email is already registered.");

        var verification = await context.EmailVerifications
            .Where(x => x.Email == email && x.ConsumedAtUtc == null)
            .OrderByDescending(x => x.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        var now = DateTime.UtcNow;

        if (verification is null || verification.ExpiresAtUtc <= now)
            throw new ValidationException(
                "Verification code has expired. Request a new one.");

        if (verification.VerifiedAtUtc is not null)
            throw new ValidationException("This email has already been verified.");

        if (verification.Attempts >= MaxAttempts)
            throw new ValidationException(
                "Too many attempts. Request a new verification code.");

        var submittedHash = Convert.FromHexString(HashOtp(email, request.Code));
        var storedHash = Convert.FromHexString(verification.CodeHash);

        if (!CryptographicOperations.FixedTimeEquals(submittedHash, storedHash))
        {
            verification.Attempts++;
            await context.SaveChangesAsync(cancellationToken);
            throw new ValidationException("Invalid verification code.");
        }

        var registrationToken = GenerateRegistrationToken();

        verification.VerifiedAtUtc = now;
        verification.RegistrationTokenHash = HashRegistrationToken(registrationToken);
        verification.RegistrationTokenExpiresAtUtc =
            now.AddMinutes(RegistrationTokenExpiryMinutes);

        await context.SaveChangesAsync(cancellationToken);

        return new VerifyEmailResponse
        {
            RegistrationToken = registrationToken,
            Message = "Email verified successfully. Complete your registration."
        };
    }

    public async Task<(
        CompleteRegistrationResponse Response,
        RefreshTokenResult RefreshToken)> CompleteRegistrationAsync(
        CompleteRegistrationRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.RegistrationToken) ||
            string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.Password) ||
            string.IsNullOrWhiteSpace(request.ConfirmPassword) ||
            string.IsNullOrWhiteSpace(request.UserType))
        {
            throw new ValidationException("All registration fields are required.");
        }

        if (request.Password != request.ConfirmPassword)
            throw new ValidationException("Passwords do not match.");

        var userType = request.UserType.Trim().ToLowerInvariant();

        if (!AllowedUserTypes.Contains(userType))
            throw new ValidationException("Invalid user type.");

        var tokenHash = HashRegistrationToken(request.RegistrationToken);
        var now = DateTime.UtcNow;

        var verification = await context.EmailVerifications
            .Where(x =>
                x.RegistrationTokenHash == tokenHash &&
                x.VerifiedAtUtc != null &&
                x.ConsumedAtUtc == null)
            .FirstOrDefaultAsync(cancellationToken);

        if (verification is null ||
            verification.RegistrationTokenExpiresAtUtc <= now)
        {
            throw new ValidationException(
                "Registration authorization is invalid or expired. Verify your email again.");
        }

        var email = verification.Email;

        if (await userManager.FindByEmailAsync(email) is not null)
            throw new ValidationException("An account with this email already exists.");

        await using var transaction =
            await context.Database.BeginTransactionAsync(cancellationToken);

        var user = new ApplicationUser
        {
            FullName = request.FullName.Trim(),
            UserType = userType,
            Email = email,
            UserName = email,
            EmailConfirmed = true,
            Onboarded = false,
            CreatedAt = now
        };

        var result = await userManager.CreateAsync(user, request.Password);

        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(x => x.Description));
            throw new ValidationException(errors);
        }

        verification.ConsumedAtUtc = now;
        verification.RegistrationTokenHash = null;
        await context.SaveChangesAsync(cancellationToken);

        var roles = await userManager.GetRolesAsync(user);

        var accessToken = accessTokenService.GenerateToken(
            user.Id, user.Email!, user.FullName, user.UserType, roles);

        var refreshToken = await refreshTokenService.CreateAsync(
            user.Id, ipAddress, cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        var response = new CompleteRegistrationResponse
        {
            User = MapUser(user),
            AccessToken = accessToken.Token
        };

        return (response, refreshToken);
    }

    // ── Login / Refresh / Logout (unchanged) ────────────────────────────

    public async Task<(
        LoginResponse Response,
        RefreshTokenResult RefreshToken)> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            throw new ValidationException("Email and password are required.");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await userManager.FindByEmailAsync(email);

        if (user is null)
            throw new ValidationException("Invalid email or password.");

        if (!user.EmailConfirmed)
            throw new ValidationException(
                "Please verify your email before logging in.");

        var passwordValid = await userManager.CheckPasswordAsync(
            user, request.Password);

        if (!passwordValid)
            throw new ValidationException("Invalid email or password.");

        var roles = await userManager.GetRolesAsync(user);

        var accessToken = accessTokenService.GenerateToken(
            user.Id, user.Email!, user.FullName, user.UserType, roles);

        var refreshToken = await refreshTokenService.CreateAsync(
            user.Id, ipAddress, cancellationToken);

        var response = new LoginResponse
        {
            AccessToken = accessToken.Token,
            User = MapUser(user)
        };

        return (response, refreshToken);
    }

    public async Task<(LoginResponse Response, RefreshTokenResult RefreshToken)?>
        RefreshAsync(
            string refreshToken,
            string? ipAddress,
            CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(refreshToken))
            return null;

        var rotatedToken = await refreshTokenService.RotateAsync(
            refreshToken, ipAddress, cancellationToken);

        if (rotatedToken is null)
            return null;

        var user = await userManager.FindByIdAsync(rotatedToken.UserId.ToString());

        if (user is null)
        {
            await refreshTokenService.RevokeAsync(
                rotatedToken.Token, ipAddress, cancellationToken);
            return null;
        }

        var roles = await userManager.GetRolesAsync(user);

        var accessToken = accessTokenService.GenerateToken(
            user.Id, user.Email!, user.FullName, user.UserType, roles);

        var response = new LoginResponse
        {
            AccessToken = accessToken.Token,
            User = MapUser(user)
        };

        return (response, rotatedToken);
    }

    public async Task<UserResponse?> GetCurrentUserAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        return user is null ? null : MapUser(user);
    }

    public async Task LogoutAsync(
        string refreshToken,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        await refreshTokenService.RevokeAsync(
            refreshToken, ipAddress, cancellationToken);
    }

    // ── Profile update — handles receipt customization ──────────────────

    public async Task<UserResponse?> UpdateProfileAsync(
        Guid userId,
        UpdateProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());

        if (user is null)
            return null;

        if (request.FullName is not null)
        {
            if (string.IsNullOrWhiteSpace(request.FullName))
                throw new ValidationException("Full name cannot be empty.");
            user.FullName = request.FullName.Trim();
        }

        if (request.Interests is not null)
        {
            if (request.Interests.Any(string.IsNullOrWhiteSpace))
                throw new ValidationException(
                    "Interests cannot contain empty values.");

            user.Interests = request.Interests
                .Select(x => x.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        if (request.Industry is not null)
            user.Industry = request.Industry.Trim();

        if (request.Location is not null)
            user.Location = request.Location.Trim();

        if (request.PrimaryGoal is not null)
            user.PrimaryGoal = request.PrimaryGoal.Trim();

        if (request.Onboarded.HasValue)
            user.Onboarded = request.Onboarded.Value;

        // Receipt customization
        if (request.ReceiptBorderColor is not null)
        {
            if (string.IsNullOrWhiteSpace(request.ReceiptBorderColor))
            {
                user.ReceiptBorderColor = null;
            }
            else
            {
                var trimmed = request.ReceiptBorderColor.Trim();
                if (!HexColorRegex.IsMatch(trimmed))
                    throw new ValidationException(
                        "Border color must be a hex value like #F58549.");
                user.ReceiptBorderColor = trimmed.ToUpperInvariant();
            }
        }

        if (request.ReceiptLogoDataUrl is not null)
        {
            if (string.IsNullOrWhiteSpace(request.ReceiptLogoDataUrl))
            {
                user.ReceiptLogoDataUrl = null;
            }
            else
            {
                if (!request.ReceiptLogoDataUrl.StartsWith(
                        "data:image/", StringComparison.OrdinalIgnoreCase))
                {
                    throw new ValidationException(
                        "Logo must be a data URL (data:image/…).");
                }
                if (request.ReceiptLogoDataUrl.Length > 350_000)
                    throw new ValidationException("Logo is too large. Max ~250KB.");
                user.ReceiptLogoDataUrl = request.ReceiptLogoDataUrl;
            }
        }

        if (request.ReceiptFooterDesign is not null)
        {
            var footerDesign = request.ReceiptFooterDesign.Trim().ToLowerInvariant();

            if (footerDesign.Length == 0)
            {
                user.ReceiptFooterDesign = null;
            }
            else if (!ReceiptFooterDesigns.IsSupported(footerDesign))
            {
                throw new ValidationException("Unsupported receipt footer design.");
            }
            else
            {
                user.ReceiptFooterDesign = footerDesign;
            }
        }

        if (request.ReceiptFooterMessage is not null)
        {
            var footerMessage = request.ReceiptFooterMessage.Trim();

            if (footerMessage.Length > ReceiptFooterDesigns.MaxFooterMessageLength)
                throw new ValidationException(
                    $"Footer message must be {ReceiptFooterDesigns.MaxFooterMessageLength} characters or fewer.");

            user.ReceiptFooterMessage = footerMessage.Length == 0
                ? null
                : footerMessage;
        }

        if (request.ReceiptShowPaymentBreakdown.HasValue)
            user.ReceiptShowPaymentBreakdown = request.ReceiptShowPaymentBreakdown.Value;

        if (request.ReceiptShowTransactionRefs.HasValue)
            user.ReceiptShowTransactionRefs = request.ReceiptShowTransactionRefs.Value;

        if (request.ReceiptShowQr.HasValue)
            user.ReceiptShowQr = request.ReceiptShowQr.Value;

        if (request.ReceiptShowMemo.HasValue)
            user.ReceiptShowMemo = request.ReceiptShowMemo.Value;

        if (request.BusinessName is not null)
        {
            var businessName = request.BusinessName.Trim();

            if (businessName.Length > 120)
                throw new ValidationException(
                    "Business name must be 120 characters or fewer.");

            user.BusinessName = string.IsNullOrWhiteSpace(businessName)
                ? null
                : businessName;
        }

        var result = await userManager.UpdateAsync(user);

        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(x => x.Description));
            throw new ValidationException(errors);
        }

        return MapUser(user);
    }

    // ── Password reset (unchanged) ──────────────────────────────────────

    public async Task ForgotPasswordAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.Email))
            throw new ValidationException("Email is required.");

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await userManager.FindByEmailAsync(email);

        if (user is null || !user.EmailConfirmed)
            return;

        var token = await userManager.GeneratePasswordResetTokenAsync(user);

        var resetUrl = configuration["Frontend:PasswordResetUrl"]
            ?? throw new InvalidOperationException("Password reset URL is missing.");

        if (!Uri.TryCreate(resetUrl, UriKind.Absolute, out var resetUri))
            throw new InvalidOperationException("Password reset URL is invalid.");

        var separator = string.IsNullOrEmpty(resetUri.Query) ? "?" : "&";

        var resetLink =
            $"{resetUrl}{separator}email={Uri.EscapeDataString(email)}" +
            $"&token={Uri.EscapeDataString(token)}";

        var safeLink = HtmlEncoder.Default.Encode(resetLink);

        var htmlBody = $"""
            <h2>Reset your SafeBill password</h2>
            <p>We received a request to reset your password.</p>
            <p>Click the link below to choose a new password:</p>
            <p><a href="{safeLink}">Reset my password</a></p>
            <p>This link expires according to your password-reset token settings.</p>
            <p>If you did not request this, you can ignore this email.</p>
            """;

        await emailService.SendEmailAsync(
            email, "Reset your SafeBill password", htmlBody, cancellationToken);
    }

    public async Task ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Token) ||
            string.IsNullOrWhiteSpace(request.NewPassword) ||
            string.IsNullOrWhiteSpace(request.ConfirmPassword))
        {
            throw new ValidationException("All password reset fields are required.");
        }

        if (request.NewPassword != request.ConfirmPassword)
            throw new ValidationException("Passwords do not match.");

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await userManager.FindByEmailAsync(email);

        if (user is null)
            throw new ValidationException("Invalid or expired password reset link.");

        var result = await userManager.ResetPasswordAsync(
            user, request.Token, request.NewPassword);

        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(x => x.Description));
            throw new ValidationException(errors);
        }
    }

    // ── Map ─────────────────────────────────────────────────────────────

    private static UserResponse MapUser(ApplicationUser user)
    {
        return new UserResponse
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email!,
            UserType = user.UserType,
            Interests = user.Interests,
            Industry = user.Industry,
            Location = user.Location,
            PrimaryGoal = user.PrimaryGoal,
            Onboarded = user.Onboarded,
            CreatedAt = user.CreatedAt,
            ReceiptBorderColor = user.ReceiptBorderColor,
            ReceiptLogoDataUrl = user.ReceiptLogoDataUrl,
            ReceiptFooterDesign = user.ReceiptFooterDesign,
            ReceiptFooterMessage = user.ReceiptFooterMessage,
            ReceiptShowPaymentBreakdown = user.ReceiptShowPaymentBreakdown,
            ReceiptShowTransactionRefs = user.ReceiptShowTransactionRefs,
            ReceiptShowQr = user.ReceiptShowQr,
            ReceiptShowMemo = user.ReceiptShowMemo,
            BusinessName = user.BusinessName,
            WalletAddress = user.WalletAddress,
        };
    }

    // ── Helpers ─────────────────────────────────────────────────────────

    private static string GenerateOtp()
    {
        return RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
    }

    private static string GenerateRegistrationToken()
    {
        return Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    private string HashOtp(string email, string code)
    {
        var secret = configuration["Otp:HashKey"]
            ?? throw new InvalidOperationException("OTP hash key is missing.");

        var key = Convert.FromBase64String(secret);
        var data = Encoding.UTF8.GetBytes($"{email}:{code}");

        return Convert.ToHexString(HMACSHA256.HashData(key, data));
    }

    private static string HashRegistrationToken(string token)
    {
        return Convert.ToHexString(
            SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }
}
