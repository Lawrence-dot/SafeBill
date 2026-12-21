
using System.Globalization;
using System.Numerics;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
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

    private readonly HttpClient _http = new()
    {
        Timeout = TimeSpan.FromSeconds(30)
    };

    private long _lastProcessedBlock;

    private sealed record TokenDefinition(
        string Currency,
        string Address,
        int Decimals);

    private List<TokenDefinition> SupportedTokens =>
        new()
        {
            new TokenDefinition(
                "USDC",
                _options.UsdcAddress,
                _options.UsdcDecimals),

            new TokenDefinition(
                "USDT",
                _options.UsdtAddress,
                _options.UsdtDecimals)
        };

    public PaymentWatcherService(
        IServiceProvider services,
        IOptions<PaymentWatcherOptions> options,
        ILogger<PaymentWatcherService> logger)
    {
        _services = services;
        _logger = logger;
        _options = options.Value;
    }

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        if (!_options.Enabled)
        {
            _logger.LogInformation("Hinkal payment watcher is disabled");
            return;
        }

        var tokens = SupportedTokens;

        if (string.IsNullOrWhiteSpace(_options.RpcUrl) ||
            string.IsNullOrWhiteSpace(_options.FactoryAddress) ||
            tokens.Any(t =>
                string.IsNullOrWhiteSpace(t.Address) ||
                t.Decimals is < 0 or > 28))
        {
            _logger.LogWarning(
                "Hinkal watcher has invalid RPC, factory or token configuration");
            return;
        }

        if (tokens.Select(t => t.Address)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count() != tokens.Count)
        {
            _logger.LogWarning(
                "Hinkal watcher token addresses must be unique");
            return;
        }

        _logger.LogInformation(
            "Hinkal watcher starting: chain={Chain}, factory={Factory}, " +
            "tokens={Tokens}, poll={Poll}s",
            _options.ChainId,
            _options.FactoryAddress,
            string.Join(", ", tokens.Select(t =>
                $"{t.Currency}:{t.Address} ({t.Decimals} decimals)")),
            _options.PollIntervalSeconds);

        await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);

        try
        {
            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var openCount = await db.Invoices.CountAsync(
                i => i.Status == InvoiceStatus.Pending ||
                     i.Status == InvoiceStatus.PartiallyPaid,
                stoppingToken);

            _logger.LogInformation(
                "Hinkal watcher: {Count} open invoice(s) to watch",
                openCount);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "Could not count open invoices at startup");
        }

        if (_options.BackfillBlock is long backfillBlock)
        {
            try
            {
                _logger.LogInformation(
                    "Starting Hinkal backfill for block {Block}",
                    backfillBlock);

                var backfillLogs = await GetSettlementLogsAsync(
                    backfillBlock,
                    backfillBlock,
                    stoppingToken);

                await ProcessSettlementLogsAsync(
                    backfillLogs,
                    stoppingToken);

                _logger.LogInformation(
                    "Hinkal backfill completed for block {Block}",
                    backfillBlock);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Hinkal backfill failed for block {Block}",
                    backfillBlock);
            }
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await PollAsync(stoppingToken);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Hinkal settlement polling failed");
            }

            try
            {
                await Task.Delay(
                    TimeSpan.FromSeconds(
                        Math.Max(1, _options.PollIntervalSeconds)),
                    stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation("Hinkal payment watcher stopped");
    }

    private async Task PollAsync(CancellationToken ct)
    {
        var currentBlock = await GetBlockNumberAsync(ct);
        var toBlock = currentBlock - _options.ConfirmationsRequired;

        if (toBlock <= 0)
            return;

        if (_lastProcessedBlock == 0)
        {
            _lastProcessedBlock = Math.Max(
                0,
                currentBlock - _options.LookbackBlocks - 1);

            _logger.LogInformation(
                "Hinkal watcher starting scan from block {Start} (current {Current})",
                _lastProcessedBlock + 1,
                currentBlock);
        }

        if (toBlock <= _lastProcessedBlock)
            return;

        var fromBlock = _lastProcessedBlock + 1;

        var logs = await GetSettlementLogsAsync(
            fromBlock,
            toBlock,
            ct);

        if (logs.Count > 0)
        {
            _logger.LogInformation(
                "Fetched {Count} Hinkal settlement event(s) from block {From} to {To}",
                logs.Count,
                fromBlock,
                toBlock);
        }

        await ProcessSettlementLogsAsync(logs, ct);

        _lastProcessedBlock = toBlock;
    }

    private async Task<long> GetBlockNumberAsync(
        CancellationToken ct)
    {
        var payload = new
        {
            jsonrpc = "2.0",
            id = 1,
            method = "eth_blockNumber",
            @params = Array.Empty<object>()
        };

        var result = await SendRpcAsync<JsonElement>(payload, ct);

        return ParseHexLong(result.GetString() ?? "0x0");
    }

    private async Task<List<HinkalSettlementLog>> GetSettlementLogsAsync(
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
            long fromBlock,
            long toBlock,
            CancellationToken ct)
    {
        try
        {
            return await FetchLogChunkAsync(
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
                "eth_getLogs range {From}-{To} exceeded max results. Splitting at {Mid}",
                fromBlock,
                toBlock,
                mid);

            var left = await FetchLogChunkWithFallbackAsync(
                fromBlock,
                mid,
                ct);

            var right = await FetchLogChunkWithFallbackAsync(
                mid + 1,
                toBlock,
                ct);

            return left.Concat(right).ToList();
        }
    }

    private async Task<List<HinkalSettlementLog>> FetchLogChunkAsync(
        long fromBlock,
        long toBlock,
        CancellationToken ct)
    {
        var tokens = SupportedTokens;

        var tokenTopics = tokens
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
                    address = _options.FactoryAddress.ToLowerInvariant(),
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
                _options.FactoryAddress,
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

            var token = tokens.FirstOrDefault(t =>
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
                    "Ignoring malformed Hinkal settlement event: {Data}",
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

            using var response = await _http.PostAsync(
                _options.RpcUrl,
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
                        "Arc RPC returned HTTP {StatusCode}. Retry {Attempt}/{MaxAttempts} in {DelaySeconds} seconds.",
                        statusCode,
                        attempt,
                        maxAttempts,
                        delay.TotalSeconds);

                    await Task.Delay(delay, ct);
                    continue;
                }

                throw new HttpRequestException(
                    $"Arc RPC returned HTTP {statusCode}: {responseJson}",
                    null,
                    response.StatusCode);
            }

            using var doc = JsonDocument.Parse(responseJson);

            if (doc.RootElement.TryGetProperty(
                "error",
                out var error))
            {
                throw new InvalidOperationException(
                    $"RPC error: {error}");
            }

            var result = doc.RootElement.GetProperty("result");

            return JsonSerializer.Deserialize<T>(
                result.GetRawText())
                ?? throw new InvalidOperationException(
                    "RPC returned null");
        }

        throw new InvalidOperationException(
            "Arc RPC retry attempts exhausted.");
    }

    private async Task ProcessSettlementLogsAsync(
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
            .Where(i => vaultAddresses.Contains(i.LinkId.ToLower()))
            .ToListAsync(ct);

        var invoiceByLink = invoices
            .ToDictionary(
                i => i.LinkId.ToLowerInvariant(),
                i => i);

        if (invoiceByLink.Count == 0)
        {
            _logger.LogDebug(
                "No matching invoices found for {Count} settlement event(s)",
                logs.Count);
            return;
        }

        var txHashes = logs
            .Select(l => l.TxHash)
            .Distinct()
            .ToList();

        var existing = await db.PaymentEvents
            .Where(p =>
                p.ChainId == _options.ChainId &&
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
                    "Ignoring {Token} settlement for invoice {InvoiceId} denominated in {InvoiceCurrency}",
                    log.Currency,
                    invoice.Id,
                    invoice.Currency);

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
                ChainId = _options.ChainId,
                VaultAddress = vault,
                TokenAddress = log.TokenAddress.ToLowerInvariant(),
                Amount = log.DepositAmount,
                RelayFee = log.RelayFee,
                DetectedAt = now
            };

            db.PaymentEvents.Add(paymentEvent);

            invoice.AmountPaid += log.DepositAmount;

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
                "Hinkal settlement recorded: invoice={InvoiceId}, " +
                "net={NetAmount} {Currency}, fee={RelayFee}, " +
                "total={Paid}/{Total}, status={Status}, tx={TxHash}, logIndex={LogIndex}",
                invoice.Id,
                log.DepositAmount,
                log.Currency,
                log.RelayFee,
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

    public override void Dispose()
    {
        _http.Dispose();
        base.Dispose();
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
}
