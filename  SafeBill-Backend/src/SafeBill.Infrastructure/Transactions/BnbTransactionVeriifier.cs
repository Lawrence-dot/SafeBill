
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Numerics;
using System.Text.Json;
using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;

namespace SafeBill.Infrastructure.Transactions;

public class BnbTransactionVerifier(
    HttpClient httpClient,
    IConfiguration configuration)
{
    private const string BnbUsdtAddress =
        "0x55d398326f99059fF775485246999027B3197955";

    private const string HinkalContractAddress =
        "0x7cb60446d7635C68EDf1c568cac74A1f98c1Cfa4";

    private const string TransferEventTopic =
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

    private const int BnbChainId = 56;
    private const int UsdtDecimals = 18;
    private const int RequiredConfirmations = 15;

    public async Task VerifyUsdtTransferAsync(
        string transactionHash,
        string recipientAddress,
        decimal expectedAmount,
        CancellationToken cancellationToken = default)
    {
        var rpcUrl = configuration["Blockchain:BnbRpcUrl"];

        if (string.IsNullOrWhiteSpace(rpcUrl))
            throw new InvalidOperationException(
                "BNB Chain RPC URL is not configured.");

        if (!Uri.TryCreate(rpcUrl, UriKind.Absolute, out var rpcUri) ||
            rpcUri.Scheme != Uri.UriSchemeHttps)
            throw new InvalidOperationException(
                "The BNB Chain RPC URL must be a valid HTTPS endpoint.");

        if (string.IsNullOrWhiteSpace(transactionHash) ||
            !System.Text.RegularExpressions.Regex.IsMatch(
                transactionHash,
                @"^0x[a-fA-F0-9]{64}$"))
            throw new ValidationException(
                "Invalid transaction hash.");

        if (string.IsNullOrWhiteSpace(recipientAddress) ||
            !System.Text.RegularExpressions.Regex.IsMatch(
                recipientAddress,
                @"^0x[a-fA-F0-9]{40}$"))
            throw new ValidationException(
                "Invalid withdrawal recipient address.");

        if (expectedAmount <= 0)
            throw new ValidationException(
                "Expected withdrawal amount must be greater than zero.");

        var chainId = await SendRpcAsync(
            rpcUri,
            "eth_chainId",
            [],
            cancellationToken);

        if (chainId.GetString() is not "0x38")
            throw new InvalidOperationException(
                "The configured RPC endpoint is not connected to BNB Chain Mainnet.");

        var transaction = await SendRpcAsync(
            rpcUri,
            "eth_getTransactionByHash",
            [transactionHash],
            cancellationToken);

        if (transaction.ValueKind == JsonValueKind.Null)
            throw new ValidationException(
                "The transaction could not be found on BNB Chain.");

        if (!transaction.TryGetProperty("hash", out var transactionHashElement) ||
            !string.Equals(
                transactionHashElement.GetString(),
                transactionHash,
                StringComparison.OrdinalIgnoreCase))
            throw new ValidationException(
                "The returned transaction does not match the submitted hash.");

        if (!transaction.TryGetProperty("to", out var transactionTo) ||
            !string.Equals(
                transactionTo.GetString(),
                HinkalContractAddress,
                StringComparison.OrdinalIgnoreCase))
            throw new ValidationException(
                "The transaction was not sent to the official Hinkal contract.");

        var receipt = await SendRpcAsync(
            rpcUri,
            "eth_getTransactionReceipt",
            [transactionHash],
            cancellationToken);

        if (receipt.ValueKind == JsonValueKind.Null)
            throw new ValidationException(
                "The transaction has not been mined or could not be found on BNB Chain.");

        if (!receipt.TryGetProperty("transactionHash", out var receiptHash) ||
            !string.Equals(
                receiptHash.GetString(),
                transactionHash,
                StringComparison.OrdinalIgnoreCase))
            throw new ValidationException(
                "The transaction receipt does not match the submitted hash.");

        if (!receipt.TryGetProperty("status", out var status) ||
            status.GetString() != "0x1")
            throw new ValidationException(
                "The BNB Chain withdrawal transaction was unsuccessful.");

        if (!receipt.TryGetProperty("blockNumber", out var blockNumber))
            throw new ValidationException(
                "The transaction receipt does not contain a block number.");

        var transactionBlock = ParseHexQuantity(blockNumber.GetString());

        var latestBlockResponse = await SendRpcAsync(
            rpcUri,
            "eth_blockNumber",
            [],
            cancellationToken);

        var latestBlock = ParseHexQuantity(
            latestBlockResponse.GetString());

        if (latestBlock < transactionBlock)
            throw new ValidationException(
                "Unable to verify the transaction confirmation depth.");

        var confirmations =
            latestBlock - transactionBlock + BigInteger.One;

        if (confirmations < RequiredConfirmations)
            throw new ValidationException(
                $"The transaction has {confirmations} confirmations. " +
                $"{RequiredConfirmations} confirmations are required before submission.");

        var latestReceipt = await SendRpcAsync(
            rpcUri,
            "eth_getTransactionReceipt",
            [transactionHash],
            cancellationToken);

        if (latestReceipt.ValueKind == JsonValueKind.Null ||
            !latestReceipt.TryGetProperty("blockHash", out var latestBlockHash) ||
            !receipt.TryGetProperty("blockHash", out var initialBlockHash) ||
            !string.Equals(
                latestBlockHash.GetString(),
                initialBlockHash.GetString(),
                StringComparison.OrdinalIgnoreCase))
            throw new ValidationException(
                "The transaction block changed during verification. Please retry.");

        if (!latestReceipt.TryGetProperty("status", out var latestStatus) ||
            latestStatus.GetString() != "0x1")
            throw new ValidationException(
                "The transaction is no longer confirmed as successful.");

        if (!latestReceipt.TryGetProperty("logs", out var logs) ||
            logs.ValueKind != JsonValueKind.Array)
            throw new ValidationException(
                "The transaction does not contain verifiable transfer events.");

        var expectedAmountRaw = ToTokenUnits(expectedAmount);

        var expectedSenderTopic = ToAddressTopic(HinkalContractAddress);
        var expectedRecipientTopic = ToAddressTopic(recipientAddress);

        var matchingTransfers = 0;
        var actualAmountRaw = BigInteger.Zero;

        foreach (var log in logs.EnumerateArray())
        {
            if (!log.TryGetProperty("address", out var contract) ||
                !string.Equals(
                    contract.GetString(),
                    BnbUsdtAddress,
                    StringComparison.OrdinalIgnoreCase))
                continue;

            if (!log.TryGetProperty("topics", out var topics) ||
                topics.ValueKind != JsonValueKind.Array ||
                topics.GetArrayLength() != 3)
                continue;

            var topic0 = topics[0].GetString();
            var topic1 = topics[1].GetString();
            var topic2 = topics[2].GetString();

            if (!string.Equals(
                    topic0,
                    TransferEventTopic,
                    StringComparison.OrdinalIgnoreCase))
                continue;

            if (!string.Equals(
                    topic1,
                    expectedSenderTopic,
                    StringComparison.OrdinalIgnoreCase))
                continue;

            if (!string.Equals(
                    topic2,
                    expectedRecipientTopic,
                    StringComparison.OrdinalIgnoreCase))
                continue;

            if (!log.TryGetProperty("data", out var data))
                continue;

            var dataHex = data.GetString();

            if (string.IsNullOrWhiteSpace(dataHex) ||
                !System.Text.RegularExpressions.Regex.IsMatch(
                    dataHex,
                    @"^0x[a-fA-F0-9]{64}$"))
                continue;

            matchingTransfers++;

            actualAmountRaw = BigInteger.Parse(
                "0" + dataHex[2..],
                NumberStyles.AllowHexSpecifier,
                CultureInfo.InvariantCulture);
        }

        if (matchingTransfers != 1)
            throw new ValidationException(
                "The transaction does not contain exactly one matching Hinkal USDT withdrawal.");

        if (actualAmountRaw != expectedAmountRaw)
            throw new ValidationException(
                "The on-chain USDT transfer amount does not match the authorized withdrawal amount.");
    }

    private async Task<JsonElement> SendRpcAsync(
        Uri rpcUri,
        string method,
        object[] parameters,
        CancellationToken cancellationToken)
    {
        using var response = await httpClient.PostAsJsonAsync(
            rpcUri,
            new
            {
                jsonrpc = "2.0",
                method,
                @params = parameters,
                id = 1
            },
            cancellationToken);

        response.EnsureSuccessStatusCode();

        await using var stream = await response.Content.ReadAsStreamAsync(
            cancellationToken);

        using var document = await JsonDocument.ParseAsync(
            stream,
            cancellationToken: cancellationToken);

        var root = document.RootElement;

        if (root.TryGetProperty("error", out var rpcError))
            throw new InvalidOperationException(
                $"BNB RPC error: {rpcError}");

        if (!root.TryGetProperty("result", out var result))
            throw new InvalidOperationException(
                "BNB RPC returned an invalid response.");

        return result.Clone();
    }

    private static string ToAddressTopic(string address)
    {
        return "0x" + address[2..].PadLeft(64, '0');
    }

    private static BigInteger ParseHexQuantity(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) ||
            !value.StartsWith("0x", StringComparison.OrdinalIgnoreCase))
            throw new ValidationException(
                "Invalid block number returned by BNB Chain.");

        return BigInteger.Parse(
            "0" + value[2..],
            NumberStyles.AllowHexSpecifier,
            CultureInfo.InvariantCulture);
    }

    private static BigInteger ToTokenUnits(decimal amount)
    {
        var formatted = amount.ToString(
            "0.000000",
            CultureInfo.InvariantCulture);

        var parts = formatted.Split('.');

        var whole = BigInteger.Parse(
            parts[0],
            CultureInfo.InvariantCulture);

        var fraction = BigInteger.Parse(
            parts[1].PadRight(UsdtDecimals, '0'),
            CultureInfo.InvariantCulture);

        return whole * BigInteger.Pow(10, UsdtDecimals) + fraction;
    }
}
