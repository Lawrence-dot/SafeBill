using SafeBill.Application.Features.Invoices.DTOs;

namespace SafeBill.Application.Features.Invoices.Interfaces;

public interface IInvoiceService
{
    Task<IReadOnlyList<InvoiceResponse>> ListAsync(
        Guid userId,
        string? status,
        string? q,
        int take,
        int skip,
        bool includePayments = false,
        CancellationToken cancellationToken = default);

    Task<InvoiceResponse?> GetAsync(
        Guid userId,
        Guid id,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PaymentSummary>> ListRecentPaymentsAsync(
        Guid userId,
        int take,
        CancellationToken cancellationToken = default);

    Task<InvoiceResponse> CreateAsync(
        Guid userId,
        CreateInvoiceRequest request,
        CancellationToken cancellationToken = default);

    Task<InvoiceResponse?> UpdateAsync(
        Guid userId,
        Guid id,
        UpdateInvoiceRequest request,
        CancellationToken cancellationToken = default);

    Task DeleteAsync(
        Guid userId,
        Guid id,
        CancellationToken cancellationToken = default);
}