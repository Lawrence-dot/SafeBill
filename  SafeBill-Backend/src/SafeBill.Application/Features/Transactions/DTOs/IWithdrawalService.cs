using SafeBill.Application.Features.Transactions.DTOs;

namespace SafeBill.Application.Features.Transactions.Interfaces;

public interface IWithdrawalService
{
    Task<AuthorizedWithdrawalDto> AuthorizeAsync(
        Guid userId,
        AuthorizeWithdrawalRequest request,
        CancellationToken cancellationToken = default);

    Task SubmitAsync(
        Guid userId,
        Guid withdrawalId,
        SubmitWithdrawalRequest request,
        CancellationToken cancellationToken = default);
}