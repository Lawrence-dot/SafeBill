
using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Application.Features.Transactions.Interfaces;
using SafeBill.Infrastructure.Persistence.Context;
using SafeBill.Infrastructure.Transactions;

namespace SafeBill.Infrastructure.Transactions.Services;

public class WithdrawalService(
    AppDbContext db,
    ITransactionPinService transactionPinService,
    BnbTransactionVerifier bnbTransactionVerifier)
    : IWithdrawalService
{
    private const int ArcTestnetChainId = 5042002;
    private const int BnbChainId = 56;

    public async Task<AuthorizedWithdrawalDto> AuthorizeAsync(
        Guid userId,
        AuthorizeWithdrawalRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.GrossAmount <= 0)
            throw new ValidationException(
                "Withdrawal amount must be greater than zero.");

        if (request.FeeAmount < 0)
            throw new ValidationException(
                "Withdrawal fee cannot be negative.");

        if (request.NetAmount <= 0)
            throw new ValidationException(
                "Recipient amount must be greater than zero.");

        if (request.FeeAmount >= request.GrossAmount)
            throw new ValidationException(
                "Withdrawal fee must be less than the withdrawal amount.");

        if (request.GrossAmount !=
            request.FeeAmount + request.NetAmount)
            throw new ValidationException(
                "Withdrawal amounts do not reconcile.");

        var currency = request.Currency.Trim().ToUpperInvariant();

        if (currency is not ("USDC" or "USDT"))
            throw new ValidationException(
                "Only USDC and USDT withdrawals are supported.");

        var isSupportedNetwork = request.ChainId switch
        {
            ArcTestnetChainId => true,
            BnbChainId => currency == "USDT",
            _ => false
        };

        if (!isSupportedNetwork)
            throw new ValidationException(
                "Unsupported withdrawal network and currency combination.");

        await transactionPinService.VerifyPinAsync(
            userId,
            new VerifyTransactionPinRequest
            {
                Pin = request.Pin
            },
            cancellationToken);

        var withdrawal = new Withdrawal
        {
            UserId = userId,
            GrossAmount = request.GrossAmount,
            RelayFee = request.FeeAmount,
            NetAmount = request.NetAmount,
            Currency = currency,
            RecipientAddress = request.RecipientAddress,
            ChainId = request.ChainId,
            Status = WithdrawalStatus.Authorized,
            CreatedAt = DateTimeOffset.UtcNow
        };

        db.Withdrawals.Add(withdrawal);
        await db.SaveChangesAsync(cancellationToken);

        return new AuthorizedWithdrawalDto
        {
            Id = withdrawal.Id,
            GrossAmount = withdrawal.GrossAmount,
            FeeAmount = withdrawal.RelayFee,
            NetAmount = withdrawal.NetAmount,
            Currency = withdrawal.Currency,
            RecipientAddress = withdrawal.RecipientAddress,
            ChainId = withdrawal.ChainId,
            Status = withdrawal.Status.ToString(),
            CreatedAt = withdrawal.CreatedAt
        };
    }

    public async Task SubmitAsync(
        Guid userId,
        Guid withdrawalId,
        SubmitWithdrawalRequest request,
        CancellationToken cancellationToken = default)
    {
        var withdrawal = await db.Withdrawals
            .SingleOrDefaultAsync(
                x => x.Id == withdrawalId && x.UserId == userId,
                cancellationToken);

        if (withdrawal is null)
            throw new ValidationException("Withdrawal was not found.");

        if (withdrawal.Status != WithdrawalStatus.Authorized)
            throw new ValidationException(
                "This withdrawal is no longer available for submission.");

        var hashExists = await db.Withdrawals.AnyAsync(
            x => x.ChainId == withdrawal.ChainId &&
                x.TransactionHash == request.TransactionHash,
            cancellationToken);

        if (hashExists)
            throw new ValidationException(
                "This transaction hash has already been submitted.");

        if (withdrawal.ChainId == BnbChainId)
        {
            if (withdrawal.Currency != "USDT")
                throw new ValidationException(
                    "Only USDT withdrawals are supported on BNB Chain.");

            await bnbTransactionVerifier.VerifyUsdtTransferAsync(
                request.TransactionHash,
                withdrawal.RecipientAddress,
                withdrawal.NetAmount,
                cancellationToken);
        }

        withdrawal.TransactionHash = request.TransactionHash;
        withdrawal.Status = WithdrawalStatus.Pending;
        withdrawal.SubmittedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }
}
