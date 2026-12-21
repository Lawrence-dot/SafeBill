using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Application.Features.Transactions.Interfaces;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/settings/transaction-pin")]
[Authorize]
public class TransactionPinController(
    ITransactionPinService transactionPinService) : ControllerBase
{
    private Guid? TryGetUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        return Guid.TryParse(claim, out var id) ? id : null;
    }

    [HttpGet]
    public async Task<IActionResult> GetPinStatus(
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        var hasPin = await transactionPinService.HasPinAsync(
            userId.Value, cancellationToken);

        return Ok(new { hasPin });
    }

    [HttpPost]
    public async Task<IActionResult> SetPin(
        [FromBody] SetTransactionPinRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            await transactionPinService.SetPinAsync(
                userId.Value, request, cancellationToken);

            return Ok(new
            {
                message = "Transaction PIN set successfully."
            });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut]
    public async Task<IActionResult> ChangePin(
        [FromBody] ChangeTransactionPinRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            await transactionPinService.ChangePinAsync(
                userId.Value, request, cancellationToken);

            return Ok(new
            {
                message = "Transaction PIN changed successfully."
            });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}