
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeBill.Application.Common.Models;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Application.Features.Invoices.DTOs;
using SafeBill.Application.Features.Invoices.Interfaces;
using SafeBill.Infrastructure.Invoices.Services;
using SafeBill.Infrastructure.Reports;

namespace SafeBill.Api.Controllers;

[ApiController]
[Route("api/v1/invoices")]
[Authorize]
public class InvoicesController(
    IInvoiceService invoiceService,
    InvoicePdfService invoicePdfService,
    IEmailService emailService,
    HistoryPdfService historyPdfService) : ControllerBase
{
    private Guid? TryGetUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");
        return Guid.TryParse(claim, out var id) ? id : null;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<InvoiceResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> List(
        [FromQuery] string? status,
        [FromQuery] string? q,
        [FromQuery] int take = 50,
        [FromQuery] int skip = 0,
        [FromQuery] bool includePayments = false,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var rows = await invoiceService.ListAsync(
            userId.Value,
            status,
            q,
            take,
            skip,
            includePayments,
            cancellationToken);

        return Ok(rows);
    }

    [HttpGet("export")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportHistory(
        [FromQuery] string? status,
        [FromQuery] string? q,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var pdf = await historyPdfService.GenerateInvoicesPdfAsync(
            userId.Value,
            status,
            q,
            cancellationToken);

        return File(
            pdf,
            "application/pdf",
            $"safebill-invoices-{DateTime.UtcNow:yyyyMMdd}.pdf");
    }

    [HttpGet("payments")]
    [ProducesResponseType(typeof(IReadOnlyList<PaymentSummary>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ListPayments(
        [FromQuery] int take = 200,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var rows = await invoiceService.ListRecentPaymentsAsync(
            userId.Value, take, cancellationToken);

        return Ok(rows);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var invoice = await invoiceService.GetAsync(userId.Value, id, cancellationToken);
        return invoice is null ? NotFound() : Ok(invoice);
    }

    [HttpPost]
    [ProducesResponseType(typeof(InvoiceResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Create(
        [FromBody] CreateInvoiceRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        try
        {
            var created = await invoiceService.CreateAsync(
                userId.Value, request, cancellationToken);
            return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPatch("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateInvoiceRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        try
        {
            var updated = await invoiceService.UpdateAsync(
                userId.Value, id, request, cancellationToken);
            return updated is null ? NotFound() : Ok(updated);
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        try
        {
            await invoiceService.DeleteAsync(userId.Value, id, cancellationToken);
            return NoContent();
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("{id:guid}/pdf")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadPdf(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var document = await invoicePdfService.CreateAsync(
            userId.Value, id, cancellationToken);

        if (document is null)
            return NotFound();

        return File(document.Content, "application/pdf", document.FileName);
    }

    [HttpPost("{id:guid}/email")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> EmailInvoice(
        Guid id,
        [FromBody] EmailDocumentRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = TryGetUserId();
        if (userId is null)
            return Unauthorized();

        var document = await invoicePdfService.CreateAsync(
            userId.Value, id, cancellationToken);

        if (document is null)
            return NotFound();

        var issuerName = HtmlEncoder.Default.Encode(document.IssuerName);
        var htmlBody = $"""
            <p>Hello,</p>
            <p>Please find attached invoice <strong>{document.InvoiceNumber}</strong>
            from {issuerName}.</p>
            <p>Thank you for your business.</p>
            """;

        await emailService.SendEmailAsync(
            request.ToEmail,
            $"Invoice {document.InvoiceNumber} from {document.IssuerName}",
            htmlBody,
            new EmailAttachment(document.FileName, document.Content),
            cancellationToken);

        return Ok(new
        {
            message = "Invoice email sent successfully.",
            recipient = request.ToEmail,
            invoiceNumber = document.InvoiceNumber
        });
    }
}
