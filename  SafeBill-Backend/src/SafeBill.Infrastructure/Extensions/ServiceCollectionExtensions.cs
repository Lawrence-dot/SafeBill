
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SafeBill.Application.Features.AI.Interfaces;
using SafeBill.Application.Features.Authentication.Interfaces;
using SafeBill.Application.Features.Invoices.Interfaces;
using SafeBill.Application.Features.Receipts.Interfaces;
using SafeBill.Application.Features.Transactions.Interfaces;
using SafeBill.Infrastructure.AI;
using SafeBill.Infrastructure.Extensions;
using SafeBill.Infrastructure.Identity;
using SafeBill.Infrastructure.Identity.Services;
using SafeBill.Infrastructure.Invoices.Services;
using SafeBill.Infrastructure.Payments;
using SafeBill.Infrastructure.Persistence.Context;
using SafeBill.Infrastructure.Receipts.Services;
using SafeBill.Infrastructure.Reports;
using SafeBill.Infrastructure.Transactions.Services;
using SafeBill.Infrastructure.Transactions;

namespace SafeBill.Infrastructure.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration
            .GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException(
                "Database connection string is missing.");

        services.AddDbContext<AppDbContext>(options =>
            options.UseSqlServer(connectionString));

        services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.User.RequireUniqueEmail = true;

                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireNonAlphanumeric = true;
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IEmailService, SmtpEmailService>();
        services.AddScoped<IAccessTokenService, AccessTokenService>();
        services.AddScoped<IRefreshTokenService, RefreshTokenService>();

        services.Configure<DataProtectionTokenProviderOptions>(options =>
        {
            options.TokenLifespan = TimeSpan.FromHours(1);
        });

        services.AddScoped<IWalletAuthService, WalletAuthService>();
        services.AddSingleton<IWalletSignatureVerifier, NethereumSignatureVerifier>();

        services.AddScoped<IInvoiceService, InvoiceService>();
        services.AddScoped<InvoicePdfService>();

        services.Configure<PaymentWatcherOptions>(
            configuration.GetSection(PaymentWatcherOptions.SectionName));

        services.AddHostedService<PaymentWatcherService>();

        services.AddScoped<IReceiptService, ReceiptService>();
        services.AddSingleton<ReceiptPdfService>();

        services.Configure<GroqOptions>(
            configuration.GetSection(GroqOptions.SectionName));

        services.AddHttpClient<IAiAssistantService, GroqAiAssistantService>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(60);
        });

        services.AddScoped<ITransactionPinService, TransactionPinService>();
        services.AddScoped<ITransactionHistoryService, TransactionHistoryService>();
        services.AddHttpClient<BnbTransactionVerifier>();
        services.AddScoped<IWithdrawalService, WithdrawalService>();

        services.AddScoped<HistoryPdfService>();

        return services;
    }
}
