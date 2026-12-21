using SafeBill.Application.Features.Transactions.DTOs;

namespace SafeBill.Application.Features.Transactions.Interfaces;

public interface ITransactionPinService
{
    Task<bool> HasPinAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task SetPinAsync(
        Guid userId,
        SetTransactionPinRequest request,
        CancellationToken cancellationToken = default);

    Task ChangePinAsync(
        Guid userId,
        ChangeTransactionPinRequest request,
        CancellationToken cancellationToken = default);

    Task VerifyPinAsync(
        Guid userId,
        VerifyTransactionPinRequest request,
        CancellationToken cancellationToken = default);
}