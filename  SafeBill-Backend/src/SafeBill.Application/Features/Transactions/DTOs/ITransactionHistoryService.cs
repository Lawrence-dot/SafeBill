using SafeBill.Application.Features.Transactions.DTOs;

namespace SafeBill.Application.Features.Transactions.Interfaces;

public interface ITransactionHistoryService
{
    Task<TransactionHistoryResponse> GetHistoryAsync(
        Guid userId,
        TransactionHistoryRequest request,
        CancellationToken cancellationToken = default);
}