using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Application.Features.Transactions.Interfaces;
using SafeBill.Infrastructure.Persistence.Context;
using SafeBill.Infrastructure.Transactions;

namespace SafeBill.Infrastructure.Transactions.Services;

public class TransactionHistoryService(AppDbContext db)
    : ITransactionHistoryService
{
    public async Task<TransactionHistoryResponse> GetHistoryAsync(
        Guid userId,
        TransactionHistoryRequest request,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);
        var skip = (page - 1) * pageSize;

        var direction = request.Direction?.Trim().ToLowerInvariant();
        var status = request.Status?.Trim().ToLowerInvariant();

        if (direction is not null &&
            direction is not ("incoming" or "outgoing"))
            throw new ValidationException(
                "Direction must be Incoming or Outgoing.");

        if (status is not null &&
            status is not ("pending" or "completed" or "failed" or "authorized"))
            throw new ValidationException("Invalid transaction status.");

        if (request.From.HasValue &&
            request.To.HasValue &&
            request.From > request.To)
            throw new ValidationException(
                "The start date cannot be later than the end date.");

        var incoming =
            from payment in db.PaymentEvents
            join invoice in db.Invoices
                on payment.InvoiceId equals invoice.Id
            where invoice.UserId == userId
            select new { Payment = payment, Invoice = invoice };

        var outgoing = db.Withdrawals
            .Where(x => x.UserId == userId);

        if (direction == "incoming")
            outgoing = outgoing.Where(_ => false);

        if (direction == "outgoing")
            incoming = incoming.Where(_ => false);

        if (request.From.HasValue)
        {
            incoming = incoming.Where(
                x => x.Payment.DetectedAt >= request.From.Value);

            outgoing = outgoing.Where(
                x => x.CreatedAt >= request.From.Value);
        }

        if (request.To.HasValue)
        {
            incoming = incoming.Where(
                x => x.Payment.DetectedAt <= request.To.Value);

            outgoing = outgoing.Where(
                x => x.CreatedAt <= request.To.Value);
        }

        if (status is not null)
        {
            if (status == "completed")
            {
                outgoing = outgoing.Where(
                    x => x.Status == WithdrawalStatus.Completed);
            }
            else if (status == "pending")
            {
                outgoing = outgoing.Where(
                    x => x.Status == WithdrawalStatus.Pending);
                incoming = incoming.Where(_ => false);
            }
            else if (status == "failed")
            {
                outgoing = outgoing.Where(
                    x => x.Status == WithdrawalStatus.Failed);
                incoming = incoming.Where(_ => false);
            }
            else if (status == "authorized")
            {
                outgoing = outgoing.Where(
                    x => x.Status == WithdrawalStatus.Authorized);
                incoming = incoming.Where(_ => false);
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim();

            incoming = incoming.Where(x =>
                x.Payment.TxHash.Contains(search) ||
                x.Invoice.ClientRef.Contains(search));

            outgoing = outgoing.Where(x =>
                (x.TransactionHash != null &&
                 x.TransactionHash.Contains(search)) ||
                x.RecipientAddress.Contains(search));
        }

        var incomingCount = await incoming.CountAsync(cancellationToken);
        var outgoingCount = await outgoing.CountAsync(cancellationToken);

        var totalCount = incomingCount + outgoingCount;

        var incomingTransactions = await incoming
            .OrderByDescending(x => x.Payment.DetectedAt)
            .Take(skip + pageSize)
            .Select(x => new TransactionHistoryItemDto
            {
                Id = x.Payment.Id,
                Direction = "Incoming",
                Status = "Completed",
                GrossAmount = x.Payment.Amount + x.Payment.RelayFee,
                FeeAmount = x.Payment.RelayFee,
                NetAmount = x.Payment.Amount,
                Currency = x.Invoice.Currency,
                Reference = x.Invoice.ClientRef,
                TransactionHash = x.Payment.TxHash,
                RecipientAddress = null,
                ChainId = x.Payment.ChainId,
                CreatedAt = x.Payment.DetectedAt
            })
            .ToListAsync(cancellationToken);

        var outgoingTransactions = await outgoing
            .OrderByDescending(x => x.CreatedAt)
            .Take(skip + pageSize)
            .Select(x => new TransactionHistoryItemDto
            {
                Id = x.Id,
                Direction = "Outgoing",
                Status = x.Status == WithdrawalStatus.Authorized
                    ? "Authorized"
                    : x.Status == WithdrawalStatus.Pending
                        ? "Pending"
                        : x.Status == WithdrawalStatus.Completed
                            ? "Completed"
                            : "Failed",
                GrossAmount = x.GrossAmount,
                FeeAmount = x.RelayFee,
                NetAmount = x.NetAmount,
                Currency = x.Currency,
                Reference = null,
                TransactionHash = x.TransactionHash,
                RecipientAddress = x.RecipientAddress,
                ChainId = x.ChainId,
                CreatedAt = x.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var transactions = incomingTransactions
            .Concat(outgoingTransactions)
            .OrderByDescending(x => x.CreatedAt)
            .Skip(skip)
            .Take(pageSize)
            .ToList();

        return new TransactionHistoryResponse
        {
            Transactions = transactions,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            TotalPages = (int)Math.Ceiling(
                totalCount / (double)pageSize)
        };
    }
}