using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Common.Models;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Application.Features.Receipts.DTOs;
using SafeBill.Application.Features.Receipts.Interfaces;
using SafeBill.Infrastructure.Receipts.Services;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/receipts")]
[Authorize]
public class ReceiptsController(
    IReceiptService receiptService,
    ReceiptPdfService pdfService,
    IEmailService emailService) : ControllerBase
{
    private Guid? TryGetUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");
        return Guid.TryParse(claim, out var id) ? id : null;
    }

    // ── List ─────────────────────────────────────────────────────────────
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ReceiptResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();
        return Ok(await receiptService.ListAsync(userId.Value, ct));
    }

    // ── Get one ──────────────────────────────────────────────────────────
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        var receipt = await receiptService.GetAsync(userId.Value, id, ct);
        return receipt is null ? NotFound() : Ok(receipt);
    }

    // ── Get by invoice (payment receipt) ─────────────────────────────────
    [HttpGet("by-invoice/{invoiceId:guid}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetByInvoice(Guid invoiceId, CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        var receipt = await receiptService.GetByInvoiceAsync(
            userId.Value, invoiceId, ct);
        return receipt is null ? NotFound() : Ok(receipt);
    }

    // ── Get settlement receipt by invoice ────────────────────────────────
    [HttpGet("settlement/by-invoice/{invoiceId:guid}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetSettlementByInvoice(
        Guid invoiceId,
        CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        var receipt = await receiptService.GetSettlementByInvoiceAsync(
            userId.Value, invoiceId, ct);
        return receipt is null ? NotFound() : Ok(receipt);
    }

    // ── Public verify (no auth) ──────────────────────────────────────────
    [AllowAnonymous]
    [HttpGet("public/{receiptNumber}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPublic(string receiptNumber, CancellationToken ct)
    {
        var receipt = await receiptService.GetPublicByNumberAsync(receiptNumber, ct);
        return receipt is null ? NotFound() : Ok(receipt);
    }

    // ── Generate payment receipt (per payment) ───────────────────────────
    [HttpPost]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Generate(
        [FromBody] GenerateReceiptRequest request,
        CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        try
        {
            var receipt = await receiptService.GenerateAsync(userId.Value, request, ct);
            return Ok(receipt);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // ── Generate settlement receipt (full payment) ───────────────────────
    [HttpPost("settlement/{invoiceId:guid}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GenerateSettlement(
        Guid invoiceId,
        [FromBody] GenerateSettlementReceiptRequest request,
        CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        try
        {
            var receipt = await receiptService.GenerateSettlementAsync(
                userId.Value, invoiceId, request, ct);
            return Ok(receipt);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // ── Update ───────────────────────────────────────────────────────────
    [HttpPatch("{id:guid}")]
    [ProducesResponseType(typeof(ReceiptResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateReceiptRequest request,
        CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        try
        {
            var receipt = await receiptService.UpdateAsync(
                userId.Value, id, request, ct);
            return receipt is null ? NotFound() : Ok(receipt);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // ── PDF download ─────────────────────────────────────────────────────
    [HttpGet("{id:guid}/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetPdf(Guid id, CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        var receipt = await receiptService.GetAsync(userId.Value, id, ct);
        if (receipt is null) return NotFound();

        var pdf = pdfService.Generate(receipt);
        return File(
            pdf,
            "application/pdf",
            $"receipt-{receipt.ReceiptNumber}.pdf");
    }

    // Send the existing receipt PDF to an email address supplied by the user.
    [HttpPost("{id:guid}/email")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> EmailReceipt(
        Guid id,
        [FromBody] EmailDocumentRequest request,
        CancellationToken ct)
    {
        var userId = TryGetUserId();
        if (userId is null) return Unauthorized();

        var receipt = await receiptService.GetAsync(userId.Value, id, ct);
        if (receipt is null) return NotFound();

        var pdf = pdfService.Generate(receipt);
        var issuerName = HtmlEncoder.Default.Encode(receipt.IssuerName);
        var htmlBody = $"""
            <p>Hello,</p>
            <p>Please find attached receipt <strong>{receipt.ReceiptNumber}</strong>
            issued by {issuerName}.</p>
            <p>Thank you.</p>
            """;

        var fileName = $"receipt-{receipt.ReceiptNumber}.pdf";
        await emailService.SendEmailAsync(
            request.ToEmail,
            $"SafeBill payment receipt {receipt.ReceiptNumber}",
            htmlBody,
            new EmailAttachment(fileName, pdf),
            ct);

        return Ok(new
        {
            message = "Receipt email sent successfully.",
            recipient = request.ToEmail,
            receiptNumber = receipt.ReceiptNumber
        });
    }

    // No Delete action — receipts are permanent.
    // DELETE /api/v1/receipts/{id} returns 405 Method Not Allowed.
}
