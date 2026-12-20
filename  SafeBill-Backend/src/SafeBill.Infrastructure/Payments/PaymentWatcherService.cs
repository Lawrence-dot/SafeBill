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
    private const string TransferTopic =
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

    private const long MaxChunkBlocks = 500;

    private readonly IServiceProvider _services;
    private readonly ILogger<PaymentWatcherService> _logger;
    private readonly PaymentWatcherOptions _options;
    private readonly HttpClient _http = new() { Timeout = TimeSpan.FromSeconds(30) };

    private long _lastProcessedBlock;

    public PaymentWatcherService(
        IServiceProvider services,
        IOptions<PaymentWatcherOptions> options,
        ILogger<PaymentWatcherService> logger)
    {
        _services = services;
        _logger = logger;
        _options = options.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.Enabled)
        {
            _logger.LogInformation("Payment watcher is disabled");
            return;
        }

        if (string.IsNullOrWhiteSpace(_options.RpcUrl) ||
            string.IsNullOrWhiteSpace(_options.UsdcAddress))
        {
            _logger.LogWarning("Payment watcher missing RpcUrl or UsdcAddress — disabled");
            return;
        }

        _logger.LogInformation(
            "Payment watcher starting: chain={Chain} usdc={Usdc} poll={Poll}s lookback={Lookback}",
            _options.ChainId, _options.UsdcAddress, _options.PollIntervalSeconds, _options.LookbackBlocks);

        await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);

        try
        {
            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var openCount = await db.Invoices.CountAsync(
                i => i.Status == InvoiceStatus.Pending || i.Status == InvoiceStatus.PartiallyPaid,
                stoppingToken);
            _logger.LogInformation(
                "Payment watcher: {Count} open invoice(s) to watch", openCount);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not count open invoices at startup");
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await PollAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Payment watcher poll failed");
            }

            try
            {
                await Task.Delay(TimeSpan.FromSeconds(_options.PollIntervalSeconds), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation("Payment watcher stopped");
    }

    private async Task PollAsync(CancellationToken ct)
    {
        var currentBlock = await GetBlockNumberAsync(ct);
        var toBlock = currentBlock - _options.ConfirmationsRequired;

        if (_lastProcessedBlock == 0)
        {
            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var maxDetected = await db.PaymentEvents
                .OrderByDescending(p => p.BlockNumber)
                .Select(p => p.BlockNumber)
                .FirstOrDefaultAsync(ct);

            var lookbackStart = currentBlock - _options.LookbackBlocks;
            _lastProcessedBlock = maxDetected > 0
                ? Math.Max(maxDetected, lookbackStart) - 1
                : lookbackStart;

            _logger.LogInformation(
                "Payment watcher starting scan from block {Start} (current {Current})",
                _lastProcessedBlock, currentBlock);
        }

        if (toBlock <= _lastProcessedBlock)
            return;

        var logs = await GetTransferLogsAsync(_lastProcessedBlock + 1, toBlock, ct);

        if (logs.Count > 0)
        {
            _logger.LogInformation(
                "Fetched {Count} USDC transfer log(s) from block {From} to {To}",
                logs.Count, _lastProcessedBlock + 1, toBlock);
        }

        await ProcessLogsAsync(logs, ct);
        _lastProcessedBlock = toBlock;
    }

    private async Task<long> GetBlockNumberAsync(CancellationToken ct)
    {
        var payload = new
        {
            jsonrpc = "2.0",
            id = 1,
            method = "eth_blockNumber",
            @params = Array.Empty<object>(),
        };

        var result = await SendRpcAsync<JsonElement>(payload, ct);
        return ParseHexLong(result.GetString() ?? "0x0");
    }

    private async Task<List<UsdcTransferLog>> GetTransferLogsAsync(
        long fromBlock, long toBlock, CancellationToken ct)
    {
        var allLogs = new List<UsdcTransferLog>();
        var current = fromBlock;

        while (current <= toBlock)
        {
            var chunkEnd = Math.Min(current + MaxChunkBlocks - 1, toBlock);
            var chunkLogs = await FetchLogChunkWithFallbackAsync(current, chunkEnd, ct);
            allLogs.AddRange(chunkLogs);
            current = chunkEnd + 1;
        }

        return allLogs;
    }

    private async Task<List<UsdcTransferLog>> FetchLogChunkWithFallbackAsync(
        long fromBlock, long toBlock, CancellationToken ct)
    {
        try
        {
            return await FetchLogChunkAsync(fromBlock, toBlock, ct);
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("exceeds max results"))
        {
            if (fromBlock >= toBlock)
                throw;

            var mid = fromBlock + (toBlock - fromBlock) / 2;
            _logger.LogWarning(
                "eth_getLogs range {From}-{To} exceeded max results — splitting at {Mid}",
                fromBlock, toBlock, mid);

            var left = await FetchLogChunkWithFallbackAsync(fromBlock, mid, ct);
            var right = await FetchLogChunkWithFallbackAsync(mid + 1, toBlock, ct);
            return left.Concat(right).ToList();
        }
    }

    private async Task<List<UsdcTransferLog>> FetchLogChunkAsync(
        long fromBlock, long toBlock, CancellationToken ct)
    {
        var payload = new
        {
            jsonrpc = "2.0",
            id = 1,
            method = "eth_getLogs",
            @params = new object[]
            {
                new
                {
                    address = _options.UsdcAddress.ToLowerInvariant(),
                    topics = new[] { TransferTopic },
                    fromBlock = "0x" + fromBlock.ToString("x"),
                    toBlock = "0x" + toBlock.ToString("x"),
                }
            },
        };

        var result = await SendRpcAsync<JsonElement>(payload, ct);
        var logs = new List<UsdcTransferLog>();

        if (result.ValueKind != JsonValueKind.Array)
            return logs;

        foreach (var item in result.EnumerateArray())
        {
            var topics = item.GetProperty("topics").EnumerateArray()
                .Select(t => t.GetString() ?? "").ToArray();

            if (topics.Length < 3) continue;

            var toTopic = topics[2];
            var toAddress = "0x" + toTopic[^40..].ToLowerInvariant();

            var dataHex = item.TryGetProperty("data", out var d)
                ? d.GetString() ?? "0x"
                : "0x";

            logs.Add(new UsdcTransferLog
            {
                TxHash = item.GetProperty("transactionHash").GetString() ?? "",
                BlockNumber = ParseHexLong(item.GetProperty("blockNumber").GetString() ?? "0x0"),
                ToAddress = toAddress,
                Data = dataHex,
                Amount = ParseAmountFromData(dataHex),
            });
        }

        return logs;
    }

    private async Task<T> SendRpcAsync<T>(object payload, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(payload);
        using var content = new StringContent(json, Encoding.UTF8, "application/json");
        using var response = await _http.PostAsync(_options.RpcUrl, content, ct);
        response.EnsureSuccessStatusCode();

        var responseJson = await response.Content.ReadAsStringAsync(ct);
        using var doc = JsonDocument.Parse(responseJson);

        if (doc.RootElement.TryGetProperty("error", out var error))
            throw new InvalidOperationException($"RPC error: {error}");

        var result = doc.RootElement.GetProperty("result");
        return JsonSerializer.Deserialize<T>(result.GetRawText())
            ?? throw new InvalidOperationException("RPC returned null");
    }

    private async Task ProcessLogsAsync(List<UsdcTransferLog> logs, CancellationToken ct)
    {
        if (logs.Count == 0) return;

        using var scope = _services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        // Load any invoice that still needs payments (pending or partially paid).
        var openInvoices = await db.Invoices
            .Where(i => i.Status == InvoiceStatus.Pending
                     || i.Status == InvoiceStatus.PartiallyPaid)
            .ToListAsync(ct);

        if (openInvoices.Count == 0)
            return;

        var invoiceByLink = openInvoices
            .ToDictionary(i => i.LinkId.ToLowerInvariant(), i => i);

        // Dedup: skip any (txHash, invoiceId) pair that's already recorded.
        var txHashes = logs.Select(l => l.TxHash).Distinct().ToList();
        var existing = await db.PaymentEvents
            .Where(p => txHashes.Contains(p.TxHash))
            .Select(p => new { p.TxHash, p.InvoiceId })
            .ToListAsync(ct);

        var existingKeys = existing
            .Select(e => (e.TxHash.ToLowerInvariant(), e.InvoiceId))
            .ToHashSet();

        var now = DateTimeOffset.UtcNow;
        var updated = false;

        foreach (var log in logs)
        {
            var toLower = log.ToAddress.ToLowerInvariant();
            if (!invoiceByLink.TryGetValue(toLower, out var invoice))
                continue;

            var key = (log.TxHash.ToLowerInvariant(), invoice.Id);
            if (existingKeys.Contains(key))
                continue;

            // Record the payment event
            db.PaymentEvents.Add(new PaymentEvent
            {
                InvoiceId = invoice.Id,
                TxHash = log.TxHash.ToLowerInvariant(),
                BlockNumber = log.BlockNumber,
                Amount = log.Amount,
                DetectedAt = now,
            });

            // Roll forward the running total and status
            invoice.AmountPaid += log.Amount;
            if (invoice.AmountPaid >= invoice.Amount)
            {
                invoice.Status = InvoiceStatus.Paid;
                invoice.PaidAt ??= now;
            }
            else
            {
                invoice.Status = InvoiceStatus.PartiallyPaid;
            }

            existingKeys.Add(key);
            updated = true;

            _logger.LogInformation(
                "Payment of {Amount} {Currency} for invoice {InvoiceId} (tx {TxHash}). " +
                "Total {Paid}/{Total} → {Status}",
                log.Amount, invoice.Currency, invoice.Id, log.TxHash,
                invoice.AmountPaid, invoice.Amount, invoice.Status);
        }

        if (updated)
            await db.SaveChangesAsync(ct);
    }

    private static long ParseHexLong(string hex)
    {
        if (string.IsNullOrEmpty(hex)) return 0;
        if (hex.StartsWith("0x", StringComparison.OrdinalIgnoreCase)) hex = hex[2..];
        return Convert.ToInt64(hex, 16);
    }

    private static decimal ParseAmountFromData(string data)
    {
        if (string.IsNullOrEmpty(data) || data == "0x") return 0m;
        var hex = data.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ? data[2..] : data;
        if (hex.Length == 0) return 0m;
        var value = BigInteger.Parse("0" + hex, System.Globalization.NumberStyles.HexNumber);
        return (decimal)value / 1_000_000m;
    }

    public override void Dispose()
    {
        _http.Dispose();
        base.Dispose();
    }
}

public class UsdcTransferLog
{
    public string TxHash { get; set; } = default!;
    public long BlockNumber { get; set; }
    public string ToAddress { get; set; } = default!;
    public string Data { get; set; } = default!;
    public decimal Amount { get; set; }
}