using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SafeBill.Application.Features.Transactions.DTOs;
using SafeBill.Application.Features.Transactions.Interfaces;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Transactions.Services;

public class TransactionPinService(
    AppDbContext db,
    IPasswordHasher<ApplicationUser> passwordHasher,
    IConfiguration configuration) : ITransactionPinService
{
    private const int MaxFailedAttempts = 5;
    private static readonly TimeSpan LockoutDuration =
        TimeSpan.FromMinutes(15);

    private readonly string _pepper =
        configuration["TransactionPin:Pepper"]
        ?? throw new InvalidOperationException(
            "Transaction PIN pepper is not configured.");

    public async Task<bool> HasPinAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        return await db.TransactionPinCredentials
            .AnyAsync(x => x.UserId == userId, cancellationToken);
    }

    public async Task SetPinAsync(
        Guid userId,
        SetTransactionPinRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await GetUserAsync(userId, cancellationToken);

        var existing = await db.TransactionPinCredentials
            .AnyAsync(x => x.UserId == userId, cancellationToken);

        if (existing)
            throw new ValidationException(
                "A transaction PIN already exists. Change your PIN instead.");

        var credential = new TransactionPinCredential
        {
            UserId = userId,
            PinHash = HashPin(user, request.Pin),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        db.TransactionPinCredentials.Add(credential);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task ChangePinAsync(
        Guid userId,
        ChangeTransactionPinRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await GetUserAsync(userId, cancellationToken);
        var credential = await GetCredentialAsync(
            userId, cancellationToken);

        EnsureNotLocked(credential);

        if (!VerifyHash(user, request.CurrentPin, credential.PinHash))
        {
            await RecordFailedAttemptAsync(
                credential, cancellationToken);

            throw new ValidationException("Current transaction PIN is incorrect.");
        }

        credential.PinHash = HashPin(user, request.NewPin);
        credential.FailedAttempts = 0;
        credential.LockedUntil = null;
        credential.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task VerifyPinAsync(
        Guid userId,
        VerifyTransactionPinRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await GetUserAsync(userId, cancellationToken);
        var credential = await GetCredentialAsync(
            userId, cancellationToken);

        EnsureNotLocked(credential);

        if (!VerifyHash(user, request.Pin, credential.PinHash))
        {
            await RecordFailedAttemptAsync(
                credential, cancellationToken);

            throw new ValidationException("Transaction PIN is incorrect.");
        }

        credential.FailedAttempts = 0;
        credential.LockedUntil = null;
        credential.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<ApplicationUser> GetUserAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        return await db.Users.SingleOrDefaultAsync(
            x => x.Id == userId, cancellationToken)
            ?? throw new ValidationException("User account was not found.");
    }

    private async Task<TransactionPinCredential> GetCredentialAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        return await db.TransactionPinCredentials
            .SingleOrDefaultAsync(
                x => x.UserId == userId, cancellationToken)
            ?? throw new ValidationException(
                "Set up your transaction PIN before withdrawing.");
    }

    private string HashPin(ApplicationUser user, string pin)
    {
        return passwordHasher.HashPassword(
            user, $"{user.Id:N}:{pin}:{_pepper}");
    }

    private bool VerifyHash(
        ApplicationUser user,
        string pin,
        string hash)
    {
        var result = passwordHasher.VerifyHashedPassword(
            user,
            hash,
            $"{user.Id:N}:{pin}:{_pepper}");

        return result != PasswordVerificationResult.Failed;
    }

    private static void EnsureNotLocked(
        TransactionPinCredential credential)
    {
        if (credential.LockedUntil is not null &&
            credential.LockedUntil > DateTimeOffset.UtcNow)
        {
            throw new ValidationException(
                $"Too many incorrect attempts. Try again after {credential.LockedUntil.Value:HH:mm} UTC.");
        }
    }

    private async Task RecordFailedAttemptAsync(
        TransactionPinCredential credential,
        CancellationToken cancellationToken)
    {
        credential.FailedAttempts++;

        if (credential.FailedAttempts >= MaxFailedAttempts)
        {
            credential.FailedAttempts = 0;
            credential.LockedUntil =
                DateTimeOffset.UtcNow.Add(LockoutDuration);
        }

        credential.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }
}