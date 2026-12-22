
using System.Globalization;
using System.Numerics;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SafeBill.Infrastructure.Invoices;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.Payments;

public class PaymentWatcherService : BackgroundService
{
    private const string SettlementTopic =
        "0xd374b2d04ae770010aabd382041020949b86db363b1c6c27b742c32a1ad14d1e";

    private const long MaxChunkBlocks = 10;

    private readonly IServiceProvider _services;
    private readonly ILogger<PaymentWatcherService> _logger;
    private readonly PaymentWatcherOptions _options;
    private readonly IConfiguration _configuration;

    private sealed record TokenDefinition(
        string Currency,
        string Address,
        int Decimals);

    private sealed record ChainConfiguration(
        string Name,
        int ChainId,
        string RpcUrl,
        string FactoryAddress,
        int PollIntervalSeconds,
        int ConfirmationsRequired,
        int LookbackBlocks,
        long? BackfillBlock,
        List<TokenDefinition> Tokens);

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        var watchers = new List<ChainConfiguration>();

        if (_options.Enabled)
        {
            watchers.Add(new ChainConfiguration(
                "Arc",
                _options.ChainId,
                _options.RpcUrl,
                _options.FactoryAddress,
                _options.PollIntervalSeconds,
                _options.ConfirmationsRequired,
                _options.LookbackBlocks,
                _options.BackfillBlock,
                new List<TokenDefinition>
                {
                    new(
                        "USDC",
                        _options.UsdcAddress,
                        _options.UsdcDecimals)
                }));
        }

        var bnb = _options.Bnb;
        var bnbRpcUrl = _configuration["Blockchain:BnbRpcUrl"];

        if (bnb.Enabled)
        {
            if (string.IsNullOrWhiteSpace(bnbRpcUrl))
            {
                _logger.LogWarning(
                    "BNB payment watcher is enabled but Blockchain:BnbRpcUrl is missing.");
            }
            else
            {
                watchers.Add(new ChainConfiguration(
                    "BNB",
                    bnb.ChainId,
                    bnbRpcUrl,
                    bnb.FactoryAddress,
                    bnb.PollIntervalSeconds,
                    bnb.ConfirmationsRequired,
                    bnb.LookbackBlocks,
                    bnb.BackfillBlock,
                    new List<TokenDefinition>
                    {
                        new(
                            "USDT",
                            bnb.UsdtAddress,
                            bnb.UsdtDecimals)
                    }));
            }
        }

        if (watchers.Count == 0)
        {
            _logger.LogInformation(
                "All Hinkal payment watchers are disabled.");
            return;
        }

        await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);

        var tasks = watchers.Select(
            watcher => WatchChainAsync(watcher, stoppingToken));

        await Task.WhenAll(tasks);
    }

    private async Task WatchChainAsync(
        ChainConfiguration chain,
        CancellationToken ct)
    {
        if (!ValidateConfiguration(chain))
            return;

        using var http = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(30)
        };

        long lastProcessedBlock = 0;

        _logger.LogInformation(
            "{Chain} Hinkal watcher starting: chain={ChainId}, factory={Factory}, tokens={Tokens}, poll={Poll}s, confirmations={Confirmations}",
            chain.Name,
            chain.ChainId,
            chain.FactoryAddress,
            string.Join(", ", chain.Tokens.Select(t =>
                $"{t.Currency}:{t.Address} ({t.Decimals} decimals)")),
            chain.PollIntervalSeconds,
            chain.ConfirmationsRequired);

        try
        {
            using var scope = _services.CreateScope();

            var db = scope.ServiceProvider
                .GetRequiredService<AppDbContext>();

            var openCount = await db.Invoices.CountAsync(
                i => i.ChainId == chain.ChainId &&
                     (i.Status == InvoiceStatus.Pending ||
                      i.Status == InvoiceStatus.PartiallyPaid),
                ct);

            _logger.LogInformation(
                "{Chain} watcher: {Count} open invoice(s) to watch",
                chain.Name,
                openCount);
        }
        catch (OperationCanceledException)
            when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "{Chain} watcher could not count open invoices",
                chain.Name);
        }

        if (chain.BackfillBlock is long backfillBlock)
        {
            try
            {
                _logger.LogInformation(
                    "{Chain} starting backfill for block {Block}",
                    chain.Name,
                    backfillBlock);

                var logs = await GetSettlementLogsAsync(
                    chain,
                    http,
                    backfillBlock,
                    backfillBlock,
                    ct);

                await ProcessSettlementLogsAsync(
                    chain,
                    logs,
                    ct);

                _logger.LogInformation(
                    "{Chain} backfill completed for block {Block}",
                    chain.Name,
                    backfillBlock);
            }
            catch (OperationCanceledException)
                when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "{Chain} backfill failed for block {Block}",
                    chain.Name,
                    backfillBlock);
            }
        }

        while (!ct.IsCancellationRequested)
        {
            try
            {
                await PollAsync(
                    chain,
                    http,
                    block => lastProcessedBlock = block,
                    () => lastProcessedBlock,
                    ct);
            }
            catch (OperationCanceledException)
                when (ct.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "{Chain} Hinkal settlement polling failed",
                    chain.Name);
            }

            try
            {
                await Task.Delay(
                    TimeSpan.FromSeconds(
                        Math.Max(1, chain.PollIntervalSeconds)),
                    ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation(
            "{Chain} Hinkal payment watcher stopped",
            chain.Name);
    }

    private bool ValidateConfiguration(ChainConfiguration chain)
    {
        if (string.IsNullOrWhiteSpace(chain.RpcUrl) ||
            string.IsNullOrWhiteSpace(chain.FactoryAddress) ||
            chain.Tokens.Count == 0 ||
            chain.Tokens.Any(t =>
                string.IsNullOrWhiteSpace(t.Address) ||
                t.Decimals is < 0 or > 28))
        {
            _logger.LogWarning(
                "{Chain} watcher has invalid RPC, factory or token configuration",
                chain.Name);

            return false;
        }

        try
        {
            _ = ToAddressTopic(chain.FactoryAddress);

            foreach (var token in chain.Tokens)
                _ = ToAddressTopic(token.Address);
        }
        catch (FormatException ex)
        {
            _logger.LogWarning(
                ex,
                "{Chain} watcher has an invalid contract address",
                chain.Name);

            return false;
        }

        if (chain.Tokens.Select(t => t.Address)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count() != chain.Tokens.Count)
        {
            _logger.LogWarning(
                "{Chain} watcher token addresses must be unique",
                chain.Name);

            return false;
        }

        return true;
    }

    private async Task PollAsync(
        ChainConfiguration chain,
        HttpClient http,
        Action<long> setLastProcessedBlock,
        Func<long> getLastProcessedBlock,
        CancellationToken ct)
    {
        var currentBlock = await GetBlockNumberAsync(
            chain,
            http,
            ct);

        var toBlock = currentBlock - chain.ConfirmationsRequired;

        if (toBlock <= 0)
            return;

        var lastProcessedBlock = getLastProcessedBlock();

        if (lastProcessedBlock == 0)
        {
            lastProcessedBlock = Math.Max(
                0,
                currentBlock - chain.LookbackBlocks - 1);

            setLastProcessedBlock(lastProcessedBlock);

            _logger.LogInformation(
                "{Chain} watcher starting scan from block {Start} (current {Current})",
                chain.Name,
                lastProcessedBlock + 1,
                currentBlock);
        }

        if (toBlock <= lastProcessedBlock)
            return;

        var fromBlock = lastProcessedBlock + 1;

        var logs = await GetSettlementLogsAsync(
            chain,
            http,
            fromBlock,
            toBlock,
            ct);

        if (logs.Count > 0)
        {
            _logger.LogInformation(
                "{Chain} fetched {Count} settlement event(s) from block {From} to {To}",
                chain.Name,
                logs.Count,
                fromBlock,
                toBlock);
        }

        await ProcessSettlementLogsAsync(
            chain,
            logs,
            ct);

        setLastProcessedBlock(toBlock);
    }

    private async Task<long> GetBlockNumberAsync(
        ChainConfiguration chain,
        HttpClient http,
        CancellationToken ct)
    {
        var payload = new
        {
            jsonrpc = "2.0",
            id = 1,
            method = "eth_blockNumber",
            @params = Array.Empty<object>()
        };

        var result = await SendRpcAsync<JsonElement>(
            chain,
            http,
            payload,
            ct);

        return ParseHexLong(result.GetString() ?? "0x0");
    }

    private async Task<List<HinkalSettlementLog>> GetSettlementLogsAsync(
        ChainConfiguration chain,
        HttpClient http,
        long fromBlock,
        long toBlock,
        CancellationToken ct)
    {
        var allLogs = new List<HinkalSettlementLog>();
        var current = fromBlock;

        while (current <= toBlock)
        {
            var chunkEnd = Math.Min(
                current + MaxChunkBlocks - 1,
                toBlock);

            var chunkLogs = await FetchLogChunkWithFallbackAsync(
                chain,
                http,
                current,
                chunkEnd,
                ct);

            allLogs.AddRange(chunkLogs);
            current = chunkEnd + 1;
        }

        return allLogs;
    }

    private async Task<List<HinkalSettlementLog>>
        FetchLogChunkWithFallbackAsync(
            ChainConfiguration chain,
            HttpClient http,
            long fromBlock,
            long toBlock,
            CancellationToken ct)
    {
        try
        {
            return await FetchLogChunkAsync(
                chain,
                http,
                fromBlock,
                toBlock,
                ct);
        }
        catch (InvalidOperationException ex)
            when (ex.Message.Contains(
                "exceeds max results",
                StringComparison.OrdinalIgnoreCase))
        {
            if (fromBlock >= toBlock)
                throw;

            var mid = fromBlock + (toBlock - fromBlock) / 2;

            _logger.LogWarning(
                "{Chain} eth_getLogs range {From}-{To} exceeded max results. Splitting at {Mid}",
                chain.Name,
                fromBlock,
                toBlock,
                mid);

            var left = await FetchLogChunkWithFallbackAsync(
                chain,
                http,
                fromBlock,
                mid,
                ct);

            var right = await FetchLogChunkWithFallbackAsync(
                chain,
                http,
                mid + 1,
                toBlock,
                ct);

            return left.Concat(right).ToList();
        }
    }

    private async Task<List<HinkalSettlementLog>> FetchLogChunkAsync(
        ChainConfiguration chain,
        HttpClient http,
        long fromBlock,
        long toBlock,
        CancellationToken ct)
    {
        var tokenTopics = chain.Tokens
            .Select(t => ToAddressTopic(t.Address))
            .ToArray();

        var payload = new
        {
            jsonrpc = "2.0",
            id = 1,
            method = "eth_getLogs",
            @params = new object[]
            {
                new
                {
                    address = chain.FactoryAddress.ToLowerInvariant(),
                    topics = new object[]
                    {
                        SettlementTopic,
                        null!,
                        tokenTopics
                    },
                    fromBlock = "0x" + fromBlock.ToString("x"),
                    toBlock = "0x" + toBlock.ToString("x")
                }
            }
        };

        var result = await SendRpcAsync<JsonElement>(
            chain,
            http,
            payload,
            ct);

        var logs = new List<HinkalSettlementLog>();

        if (result.ValueKind != JsonValueKind.Array)
            return logs;

        foreach (var item in result.EnumerateArray())
        {
            var emitter = item.TryGetProperty(
                "address",
                out var addressElement)
                ? addressElement.GetString() ?? ""
                : "";

            if (!string.Equals(
                emitter,
                chain.FactoryAddress,
                StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var topics = item.GetProperty("topics")
                .EnumerateArray()
                .Select(t => t.GetString() ?? "")
                .ToArray();

            if (topics.Length < 3 ||
                !string.Equals(
                    topics[0],
                    SettlementTopic,
                    StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var vaultAddress = ExtractTopicAddress(topics[1]);
            var tokenAddress = ExtractTopicAddress(topics[2]);

            var token = chain.Tokens.FirstOrDefault(t =>
                string.Equals(
                    t.Address,
                    tokenAddress,
                    StringComparison.OrdinalIgnoreCase));

            if (token == null)
                continue;

            var data = item.TryGetProperty(
                "data",
                out var dataElement)
                ? dataElement.GetString() ?? "0x"
                : "0x";

            if (data.Length < 130)
            {
                _logger.LogWarning(
                    "{Chain} ignoring malformed settlement event: {Data}",
                    chain.Name,
                    data);

                continue;
            }

            var depositAmount = ParseUint256Amount(
                data.Substring(2, 64),
                token.Decimals);

            var relayFee = ParseUint256Amount(
                data.Substring(66, 64),
                token.Decimals);

            var txHash = item.GetProperty("transactionHash")
                .GetString() ?? "";

            var blockNumber = ParseHexLong(
                item.GetProperty("blockNumber").GetString() ?? "0x0");

            var logIndex = ParseHexLong(
                item.GetProperty("logIndex").GetString() ?? "0x0");

            if (string.IsNullOrWhiteSpace(txHash))
                continue;

            logs.Add(new HinkalSettlementLog
            {
                TxHash = txHash.ToLowerInvariant(),
                BlockNumber = blockNumber,
                LogIndex = logIndex,
                VaultAddress = vaultAddress,
                TokenAddress = tokenAddress,
                Currency = token.Currency,
                DepositAmount = depositAmount,
                RelayFee = relayFee
            });
        }

        return logs;
    }

    private async Task<T> SendRpcAsync<T>(
        ChainConfiguration chain,
        HttpClient http,
        object payload,
        CancellationToken ct)
    {
        const int maxAttempts = 5;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            var json = JsonSerializer.Serialize(payload);

            using var content = new StringContent(
                json,
                Encoding.UTF8,
                "application/json");

            using var response = await http.PostAsync(
                chain.RpcUrl,
                content,
                ct);

            var responseJson =
                await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                var statusCode = (int)response.StatusCode;
                var shouldRetry = statusCode == 429 || statusCode >= 500;

                if (shouldRetry && attempt < maxAttempts)
                {
                    var retryAfter = response.Headers.RetryAfter?.Delta;

                    if (retryAfter == null &&
                        response.Headers.RetryAfter?.Date is DateTimeOffset retryDate)
                    {
                        retryAfter = retryDate - DateTimeOffset.UtcNow;
                    }

                    var delay =
                        retryAfter.HasValue &&
                        retryAfter.Value > TimeSpan.Zero
                            ? retryAfter.Value
                            : TimeSpan.FromSeconds(
                                Math.Min(30, Math.Pow(2, attempt)));

                    delay = delay > TimeSpan.FromSeconds(60)
                        ? TimeSpan.FromSeconds(60)
                        : delay;

                    _logger.LogWarning(
                        "{Chain} RPC returned HTTP {StatusCode}. Retry {Attempt}/{MaxAttempts} in {DelaySeconds} seconds.",
                        chain.Name,
                        statusCode,
                        attempt,
                        maxAttempts,
                        delay.TotalSeconds);

                    await Task.Delay(delay, ct);
                    continue;
                }

                throw new HttpRequestException(
                    $"{chain.Name} RPC returned HTTP {statusCode}: {responseJson}",
                    null,
                    response.StatusCode);
            }

            using var doc = JsonDocument.Parse(responseJson);

            if (doc.RootElement.TryGetProperty(
                "error",
                out var error))
            {
                throw new InvalidOperationException(
                    $"{chain.Name} RPC error: {error}");
            }

            var result = doc.RootElement.GetProperty("result");

            return JsonSerializer.Deserialize<T>(
                result.GetRawText())
                ?? throw new InvalidOperationException(
                    $"{chain.Name} RPC returned null");
        }

        throw new InvalidOperationException(
            $"{chain.Name} RPC retry attempts exhausted.");
    }

    private async Task ProcessSettlementLogsAsync(
        ChainConfiguration chain,
        List<HinkalSettlementLog> logs,
        CancellationToken ct)
    {
        if (logs.Count == 0)
            return;

        using var scope = _services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var vaultAddresses = logs
            .Select(l => l.VaultAddress.ToLowerInvariant())
            .Distinct()
            .ToList();

        var invoices = await db.Invoices
            .Where(i =>
                i.ChainId == chain.ChainId &&
                vaultAddresses.Contains(i.LinkId.ToLower()))
            .ToListAsync(ct);

        var invoiceByLink = invoices
            .ToDictionary(
                i => i.LinkId.ToLowerInvariant(),
                i => i);

        if (invoiceByLink.Count == 0)
        {
            _logger.LogDebug(
                "{Chain}: no matching invoices found for {Count} settlement event(s)",
                chain.Name,
                logs.Count);

            return;
        }

        var txHashes = logs
            .Select(l => l.TxHash)
            .Distinct()
            .ToList();

        var existing = await db.PaymentEvents
            .Where(p =>
                p.ChainId == chain.ChainId &&
                txHashes.Contains(p.TxHash))
            .Select(p => new
            {
                p.TxHash,
                p.LogIndex
            })
            .ToListAsync(ct);

        var existingKeys = existing
            .Select(e => (
                e.TxHash.ToLowerInvariant(),
                e.LogIndex))
            .ToHashSet();

        var now = DateTimeOffset.UtcNow;
        var updated = false;

        foreach (var log in logs
                     .OrderBy(l => l.BlockNumber)
                     .ThenBy(l => l.LogIndex))
        {
            var vault = log.VaultAddress.ToLowerInvariant();

            if (!invoiceByLink.TryGetValue(vault, out var invoice))
                continue;

            if (!string.Equals(
                invoice.Currency,
                log.Currency,
                StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning(
                    "{Chain}: ignoring {Token} settlement for invoice {InvoiceId} denominated in {InvoiceCurrency}",
                    chain.Name,
                    log.Currency,
                    invoice.Id,
                    invoice.Currency);

                continue;
            }

            var expectedToken = chain.Tokens.FirstOrDefault(t =>
                string.Equals(
                    t.Currency,
                    invoice.Currency,
                    StringComparison.OrdinalIgnoreCase));

            if (expectedToken == null ||
                !string.Equals(
                    expectedToken.Address,
                    log.TokenAddress,
                    StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning(
                    "{Chain}: ignoring settlement with unexpected token for invoice {InvoiceId}",
                    chain.Name,
                    invoice.Id);

                continue;
            }

            var key = (
                log.TxHash.ToLowerInvariant(),
                log.LogIndex);

            if (existingKeys.Contains(key))
                continue;

            var paymentEvent = new PaymentEvent
            {
                InvoiceId = invoice.Id,
                TxHash = log.TxHash,
                LogIndex = log.LogIndex,
                BlockNumber = log.BlockNumber,
                ChainId = chain.ChainId,
                VaultAddress = vault,
                TokenAddress = log.TokenAddress.ToLowerInvariant(),
                Amount = log.DepositAmount,
                RelayFee = log.RelayFee,
                DetectedAt = now
            };

            db.PaymentEvents.Add(paymentEvent);

           var grossPaymentAmount = log.DepositAmount + log.RelayFee;

            invoice.AmountPaid += grossPaymentAmount;

            if (invoice.AmountPaid >= invoice.Amount)
            {
                invoice.Status = InvoiceStatus.Paid;
                invoice.PaidAt ??= now;
            }
            else if (invoice.Status != InvoiceStatus.Paid)
            {
                invoice.Status = InvoiceStatus.PartiallyPaid;
            }
            existingKeys.Add(key);
            updated = true;

        _logger.LogInformation(
            "{Chain} settlement recorded: invoice={InvoiceId}, netReceived={NetAmount} {Currency}, relayFee={RelayFee}, grossPaid={GrossAmount}, totalPaid={Paid}/{Total}, status={Status}, tx={TxHash}, logIndex={LogIndex}",
            chain.Name,
            invoice.Id,
            log.DepositAmount,
            log.Currency,
            log.RelayFee,
            grossPaymentAmount,
            invoice.AmountPaid,
            invoice.Amount,
            invoice.Status,
            log.TxHash,
            log.LogIndex);
        }

        if (updated)
            await db.SaveChangesAsync(ct);
    }

    private static string ToAddressTopic(string address)
    {
        var normalized = address
            .Replace("0x", "", StringComparison.OrdinalIgnoreCase)
            .ToLowerInvariant();

        if (normalized.Length != 40 ||
            !normalized.All(Uri.IsHexDigit))
        {
            throw new FormatException(
                $"Invalid ERC-20 token address: {address}");
        }

        return "0x" + normalized.PadLeft(64, '0');
    }

    private static string ExtractTopicAddress(string topic)
    {
        if (string.IsNullOrWhiteSpace(topic) || topic.Length < 42)
            throw new FormatException(
                "Invalid indexed address in event topic.");

        return "0x" + topic[^40..].ToLowerInvariant();
    }

    private static long ParseHexLong(string hex)
    {
        if (string.IsNullOrEmpty(hex))
            return 0;

        if (hex.StartsWith(
            "0x",
            StringComparison.OrdinalIgnoreCase))
        {
            hex = hex[2..];
        }

        return Convert.ToInt64(hex, 16);
    }

    private static decimal ParseUint256Amount(
        string hex,
        int decimals)
    {
        var value = BigInteger.Parse(
            "0" + hex,
            NumberStyles.HexNumber,
            CultureInfo.InvariantCulture);

        var divisor = (decimal)BigInteger.Pow(10, decimals);

        return (decimal)value / divisor;
    }

    private sealed class HinkalSettlementLog
    {
        public string TxHash { get; set; } = default!;
        public long BlockNumber { get; set; }
        public long LogIndex { get; set; }
        public string VaultAddress { get; set; } = default!;
        public string TokenAddress { get; set; } = default!;
        public string Currency { get; set; } = default!;
        public decimal DepositAmount { get; set; }
        public decimal RelayFee { get; set; }
    }

    public PaymentWatcherService(
        IServiceProvider services,
        IOptions<PaymentWatcherOptions> options,
        IConfiguration configuration,
        ILogger<PaymentWatcherService> logger)
    {
        _services = services;
        _logger = logger;
        _options = options.Value;
        _configuration = configuration;
    }
}
