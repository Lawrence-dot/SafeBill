
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Application.Features.Transactions.Interfaces;
using SafeBill.Infrastructure.Reports;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/transactions")]
[Authorize]
public class TransactionsController(
    ITransactionHistoryService transactionHistoryService,
    IWithdrawalService withdrawalService,
    HistoryPdfService historyPdfService) : ControllerBase
{
    private Guid? TryGetUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        return Guid.TryParse(claim, out var id) ? id : null;
    }

    [HttpGet]
    public async Task<IActionResult> GetHistory(
        [FromQuery] TransactionHistoryRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            var result = await transactionHistoryService.GetHistoryAsync(
                userId.Value,
                request,
                cancellationToken);

            return Ok(result);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportHistory(
        [FromQuery] TransactionHistoryRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            var pdf = await historyPdfService.GenerateTransactionsPdfAsync(
                userId.Value,
                request,
                cancellationToken);

            return File(
                pdf,
                "application/pdf",
                $"safebill-transactions-{DateTime.UtcNow:yyyyMMdd}.pdf");
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("withdrawals/{withdrawalId:guid}/submit")]
    public async Task<IActionResult> SubmitWithdrawal(
        Guid withdrawalId,
        [FromBody] SubmitWithdrawalRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            await withdrawalService.SubmitAsync(
                userId.Value,
                withdrawalId,
                request,
                cancellationToken);

            return Ok(new
            {
                message = "Withdrawal submitted successfully.",
                withdrawalId
            });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("withdrawals/authorize")]
    public async Task<IActionResult> AuthorizeWithdrawal(
        [FromBody] AuthorizeWithdrawalRequest request,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId();

        if (userId is null)
            return Unauthorized();

        try
        {
            var result = await withdrawalService.AuthorizeAsync(
                userId.Value,
                request,
                cancellationToken);

            return Ok(result);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
