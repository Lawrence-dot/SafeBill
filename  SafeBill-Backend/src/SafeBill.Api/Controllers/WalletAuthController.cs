using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/auth/wallet")]
[AllowAnonymous]
public class WalletAuthController(
    IWalletAuthService walletAuth,
    IRefreshTokenService refreshTokenService) : ControllerBase
{
    private const string RefreshCookieName = "refresh_token";

    private static CookieOptions CreateRefreshCookieOptions(DateTime expiresAt)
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

    [HttpPost("nonce")]
    [ProducesResponseType(typeof(WalletNonceResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RequestNonce(
        [FromBody] WalletNonceRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var response = await walletAuth.RequestNonceAsync(
                request.Address, cancellationToken);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("verify")]
    [ProducesResponseType(typeof(WalletVerifyResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Verify(
        [FromBody] WalletVerifyRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var response = await walletAuth.VerifyAsync(
                request.Address, request.Signature, cancellationToken);

            var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
            var refreshToken = await refreshTokenService.CreateAsync(
                response.UserId, ipAddress, cancellationToken);

            Response.Cookies.Append(
                RefreshCookieName,
                refreshToken.Token,
                CreateRefreshCookieOptions(refreshToken.ExpiresAtUtc));

            return Ok(response);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
