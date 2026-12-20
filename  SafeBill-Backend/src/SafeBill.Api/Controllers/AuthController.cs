
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController(IAuthService authService) : ControllerBase
{
    private const string RefreshCookieName = "refresh_token";

    private CookieOptions CreateRefreshCookieOptions(DateTime expiresAt)
    {
        return new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.None,
            Expires = expiresAt,
            MaxAge = TimeSpan.FromDays(30),
            Path = "/api/v1/auth"
        };
    }

    private void SetRefreshTokenCookie(string token, DateTime expiresAt)
    {
        Response.Cookies.Append(
            RefreshCookieName,
            token,
            CreateRefreshCookieOptions(expiresAt));
    }

    [HttpPost("register/initiate")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RequestVerification(
        [FromBody] RequestVerificationRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await authService.RequestVerificationAsync(
                request,
                cancellationToken);

            return Ok(new
            {
                message = "If the email can be used for registration, a verification code will be sent."
            });
        }
        catch (ValidationException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpPost("register/verify-otp")]
    [ProducesResponseType(typeof(VerifyEmailResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> VerifyEmail(
        [FromBody] VerifyEmailRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var response = await authService.VerifyEmailAsync(
                request,
                cancellationToken);

            return Ok(response);
        }
        catch (ValidationException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }


    [HttpPost("register/complete")]
    [ProducesResponseType(
        typeof(CompleteRegistrationResponse),
        StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CompleteRegistration(
        [FromBody] CompleteRegistrationRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

            var (response, refreshToken) =
                await authService.CompleteRegistrationAsync(
                    request,
                    ipAddress,
                    cancellationToken);

            SetRefreshTokenCookie(
                refreshToken.Token,
                refreshToken.ExpiresAtUtc);

            return Ok(response);
        }
        catch (ValidationException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }


    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

            var (response, refreshToken) = await authService.LoginAsync(
                request,
                ipAddress,
                cancellationToken);

            SetRefreshTokenCookie(
                refreshToken.Token,
                refreshToken.ExpiresAtUtc);

            return Ok(response);
        }
        catch (ValidationException exception)
        {
            return Unauthorized(new { message = exception.Message });
        }
    }


    [HttpPost("refresh")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh(
        CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies[RefreshCookieName];

        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            Response.Cookies.Delete(
                RefreshCookieName,
                CreateRefreshCookieOptions(DateTime.UtcNow));

            return Unauthorized(new
            {
                message = "Refresh token is missing or invalid."
            });
        }

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

        var result = await authService.RefreshAsync(
            refreshToken,
            ipAddress,
            cancellationToken);

        if (result is null)
        {
            Response.Cookies.Delete(
                RefreshCookieName,
                CreateRefreshCookieOptions(DateTime.UtcNow));

            return Unauthorized(new
            {
                message = "Refresh token is invalid or expired. Please log in again."
            });
        }

        var (response, newRefreshToken) = result.Value;

        SetRefreshTokenCookie(
            newRefreshToken.Token,
            newRefreshToken.ExpiresAtUtc);

        return Ok(response);
    }


    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(
        CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies[RefreshCookieName];

        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

            await authService.LogoutAsync(
                refreshToken,
                ipAddress,
                cancellationToken);
        }

        Response.Cookies.Delete(
            RefreshCookieName,
            CreateRefreshCookieOptions(DateTime.UtcNow));

        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(typeof(UserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetCurrentUser(
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var user = await authService.GetCurrentUserAsync(
            userId,
            cancellationToken);

        if (user is null)
            return Unauthorized();

        return Ok(user);
    }

    [Authorize]
    [HttpPatch("profile")]
    [ProducesResponseType(typeof(UserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> UpdateProfile(
        [FromBody] UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        try
        {
            var user = await authService.UpdateProfileAsync(
                userId, request, cancellationToken);

            if (user is null)
                return Unauthorized();

            return Ok(user);
        }
        catch (ValidationException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await authService.ForgotPasswordAsync(
                request,
                cancellationToken);

            return Ok(new
            {
                message = "If an account exists with that email, a password reset link has been sent."
            });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("reset-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await authService.ResetPasswordAsync(
                request,
                cancellationToken);

            return Ok(new
            {
                message = "Your password has been reset successfully."
            });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
