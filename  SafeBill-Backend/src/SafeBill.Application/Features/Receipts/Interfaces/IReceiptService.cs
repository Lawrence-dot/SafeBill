using SafeBill.Application.Features.Receipts.DTOs;

namespace SafeBill.Application.Features.Receipts.Interfaces;

public interface IReceiptService
{
    Task<IReadOnlyList<ReceiptResponse>> ListAsync(Guid userId, CancellationToken ct = default);
    Task<ReceiptResponse?> GetAsync(Guid userId, Guid id, CancellationToken ct = default);
    Task<ReceiptResponse?> GetByInvoiceAsync(Guid userId, Guid invoiceId, CancellationToken ct = default);
    Task<ReceiptResponse?> GetSettlementByInvoiceAsync(Guid userId, Guid invoiceId, CancellationToken ct = default);
    Task<ReceiptResponse?> GetPublicByNumberAsync(string receiptNumber, CancellationToken ct = default);
    Task<ReceiptResponse> GenerateAsync(Guid userId, GenerateReceiptRequest request, CancellationToken ct = default);
    Task<ReceiptResponse> GenerateSettlementAsync(Guid userId, Guid invoiceId, GenerateSettlementReceiptRequest request, CancellationToken ct = default);
    Task<ReceiptResponse?> UpdateAsync(Guid userId, Guid id, UpdateReceiptRequest request, CancellationToken ct = default);
    Task DeleteAsync(Guid userId, Guid id, CancellationToken ct = default);
}