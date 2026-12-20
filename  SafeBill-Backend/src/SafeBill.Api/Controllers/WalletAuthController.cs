using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Features.Authentication.DTOs;
using SafeBill.Application.Features.Authentication.Interfaces;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/auth/wallet")]
[AllowAnonymous]
public class WalletAuthController(IWalletAuthService walletAuth) : ControllerBase
{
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