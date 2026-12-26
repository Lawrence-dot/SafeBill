
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Invoices;
using SafeBill.Infrastructure.Payments;
using SafeBill.Infrastructure.Receipts;
using SafeBill.Infrastructure.Transactions;

namespace SafeBill.Infrastructure.Persistence.Context;

public class AppDbContext(
    DbContextOptions<AppDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<EmailVerification> EmailVerifications => Set<EmailVerification>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<WalletNonce> WalletNonces => Set<WalletNonce>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<PaymentEvent> PaymentEvents => Set<PaymentEvent>();
    public DbSet<Withdrawal> Withdrawals => Set<Withdrawal>();
    public DbSet<TransactionPinCredential> TransactionPinCredentials =>
        Set<TransactionPinCredential>();
    public DbSet<Receipt> Receipts => Set<Receipt>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<EmailVerification>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Email)
                .HasMaxLength(256)
                .IsRequired();

            entity.Property(x => x.CodeHash)
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(x => x.RegistrationTokenHash)
                .HasMaxLength(500);

            entity.HasIndex(x => x.Email);
            entity.HasIndex(x => x.RegistrationTokenHash);
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.TokenHash)
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(x => x.TokenFamily)
                .HasMaxLength(64)
                .IsRequired();

            entity.Property(x => x.CreatedByIp).HasMaxLength(50);
            entity.Property(x => x.RevokedByIp).HasMaxLength(50);

            entity.HasIndex(x => x.TokenHash).IsUnique();
            entity.HasIndex(x => x.TokenFamily);
            entity.HasIndex(x => x.UserId);

            entity.HasOne(x => x.User)
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(x => x.UserType)
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(x => x.Industry).HasMaxLength(100);
            entity.Property(x => x.Location).HasMaxLength(150);
            entity.Property(x => x.PrimaryGoal).HasMaxLength(500);
            entity.Property(x => x.WalletAddress).HasMaxLength(42);
            entity.Property(x => x.ReceiptBorderColor).HasMaxLength(9);
            entity.Property(x => x.ReceiptLogoDataUrl).HasMaxLength(400_000);
            entity.Property(x => x.ReceiptFooterDesign).HasMaxLength(20);
            entity.Property(x => x.ReceiptFooterMessage).HasMaxLength(160);
            entity.Property(x => x.ReceiptShowPaymentBreakdown).HasDefaultValue(true);
            entity.Property(x => x.ReceiptShowTransactionRefs).HasDefaultValue(true);
            entity.Property(x => x.ReceiptShowQr).HasDefaultValue(true);
            entity.Property(x => x.ReceiptShowMemo).HasDefaultValue(true);
            entity.Property(x => x.BusinessName).HasMaxLength(120);

            entity.HasIndex(x => x.WalletAddress)
                .IsUnique()
                .HasFilter("[WalletAddress] IS NOT NULL");
        });

        modelBuilder.Entity<ApplicationUser>()
            .Property(x => x.Interests)
            .HasConversion(
                value => System.Text.Json.JsonSerializer.Serialize(
                    value,
                    (System.Text.Json.JsonSerializerOptions?)null),
                value => string.IsNullOrWhiteSpace(value)
                    ? new List<string>()
                    : System.Text.Json.JsonSerializer.Deserialize<List<string>>(
                        value,
                        (System.Text.Json.JsonSerializerOptions?)null) ?? new List<string>())
            .HasColumnType("nvarchar(max)");

        modelBuilder.Entity<WalletNonce>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Address)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.Nonce)
                .HasMaxLength(64)
                .IsRequired();

            entity.HasIndex(x => new { x.Address, x.UsedAt });
        });

        modelBuilder.Entity<Invoice>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.AmountPaid).HasPrecision(18, 6);
            entity.Property(x => x.Amount).HasPrecision(18, 6);

            entity.Property(x => x.ClientRef)
                .HasMaxLength(80)
                .IsRequired();

            entity.Property(x => x.Currency)
                .HasMaxLength(10)
                .IsRequired();

            entity.Property(x => x.Memo).HasMaxLength(140);

            entity.Property(x => x.LinkId)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.Status)
                .HasConversion<string>()
                .HasMaxLength(20);

            entity.HasIndex(x => new { x.UserId, x.CreatedAt });
            entity.HasIndex(x => x.LinkId).IsUnique();

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Withdrawal>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.GrossAmount).HasPrecision(18, 6);
            entity.Property(x => x.RelayFee).HasPrecision(18, 6);
            entity.Property(x => x.NetAmount).HasPrecision(18, 6);

            entity.Property(x => x.Currency)
                .HasMaxLength(10)
                .IsRequired();

            entity.Property(x => x.RecipientAddress)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.TransactionHash)
                .HasMaxLength(66);

            entity.Property(x => x.Status)
                .HasConversion<string>()
                .HasMaxLength(20);

            entity.HasIndex(x => new { x.UserId, x.CreatedAt });

            entity.HasIndex(x => new { x.ChainId, x.TransactionHash })
                .IsUnique()
                .HasFilter("[TransactionHash] IS NOT NULL");

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TransactionPinCredential>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.PinHash)
                .HasMaxLength(500)
                .IsRequired();

            entity.HasIndex(x => x.UserId).IsUnique();

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PaymentEvent>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.TxHash)
                .HasMaxLength(66)
                .IsRequired();

            entity.Property(x => x.VaultAddress)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.TokenAddress)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.Amount).HasPrecision(18, 6);
            entity.Property(x => x.RelayFee).HasPrecision(18, 6);

            entity.HasIndex(x => new { x.ChainId, x.TxHash, x.LogIndex })
                .IsUnique();

            entity.HasIndex(x => x.InvoiceId);
            entity.HasIndex(x => x.BlockNumber);
            entity.HasIndex(x => x.VaultAddress);

            entity.HasOne<Invoice>()
                .WithMany()
                .HasForeignKey(x => x.InvoiceId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Receipt>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.ReceiptNumber)
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(x => x.IssuerName)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(x => x.ClientName)
                .HasMaxLength(80)
                .IsRequired();

            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.Property(x => x.InvoiceAmount).HasPrecision(18, 2);

            entity.Property(x => x.Currency)
                .HasMaxLength(10)
                .IsRequired();

            entity.Property(x => x.VaultAddress)
                .HasMaxLength(42)
                .IsRequired();

            entity.Property(x => x.TxHash).HasMaxLength(66);
            entity.Property(x => x.PaymentTxHashes).HasColumnType("nvarchar(max)");
            entity.Property(x => x.Memo).HasMaxLength(140);
            entity.Property(x => x.Notes).HasMaxLength(500);
            entity.Property(x => x.BorderColor).HasMaxLength(9);
            entity.Property(x => x.LogoDataUrl).HasMaxLength(400_000);
            entity.Property(x => x.FooterDesign).HasMaxLength(20);
            entity.Property(x => x.FooterMessage).HasMaxLength(160);
            entity.Property(x => x.ContentHash).HasMaxLength(64);

            entity.Property(x => x.Kind)
                .HasConversion<string>()
                .HasMaxLength(20);

            entity.HasIndex(x => x.ReceiptNumber).IsUnique();
            entity.HasIndex(x => x.PaymentEventId).IsUnique();
            entity.HasIndex(x => x.InvoiceId);
            entity.HasIndex(x => x.UserId);

            entity.HasOne<Invoice>()
                .WithMany()
                .HasForeignKey(x => x.InvoiceId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
