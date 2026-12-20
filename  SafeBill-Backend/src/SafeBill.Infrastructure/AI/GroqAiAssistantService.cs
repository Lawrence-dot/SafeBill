using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SafeBill.Application.Features.AI.DTOs;
using SafeBill.Application.Features.AI.Interfaces;
using SafeBill.Infrastructure.Invoices;
using SafeBill.Infrastructure.Persistence.Context;

namespace SafeBill.Infrastructure.AI;

public sealed class GroqAiAssistantService(
    HttpClient httpClient,
    IOptions<GroqOptions> options,
    AppDbContext db,
    ILogger<GroqAiAssistantService> logger) : IAiAssistantService
{
    private static readonly JsonSerializerOptions JsonOptions =
        new(JsonSerializerDefaults.Web)
        {
            PropertyNameCaseInsensitive = true
        };

    private static readonly HashSet<string> AllowedCurrencies =
        new(StringComparer.OrdinalIgnoreCase) { "USDC", "USDT" };

    private readonly GroqOptions _options = options.Value;

    private const string SystemPrompt = """
        You are SafeBill's AI financial assistant.

        You help the signed-in user understand their own SafeBill invoices, payments,
        balances and general business concepts. Be clear, concise and professional.

        For questions about the user's SafeBill account, call the available read-only
        database tools. Never invent invoice records, payment records, totals, dates,
        customer details or statuses. Use only the data returned by those tools.
        Explain when a requested detail is not stored or is unavailable.

        All financial tools are already scoped to the signed-in user. Never ask for,
        infer or provide another user's data. The available invoice data does not
        contain due dates or itemised invoice lines, so do not claim that it does.

        The tools are read-only. You cannot create, update, delete, email, mark as paid
        or otherwise change invoices, receipts or payments. Never claim that you have
        performed one of those actions. A separate invoice-draft endpoint can prepare
        a draft, but a user must review and explicitly create it through the invoice API.

        You may answer general educational questions from your general knowledge.
        Do not present general estimates as the user's actual financial data. You do
        not have live web access and must say so when a question requires current data.
        Use the currency shown in the retrieved records and do not combine currencies.
        """;

    private static readonly object[] Tools =
    [
        new
        {
            type = "function",
            function = new
            {
                name = "get_financial_overview",
                description = "Get the signed-in user's total invoice counts, invoiced amounts, received amounts and outstanding balances, grouped by currency.",
                parameters = new
                {
                    type = "object",
                    properties = new { },
                    required = Array.Empty<string>(),
                    additionalProperties = false
                }
            }
        },
        new
        {
            type = "function",
            function = new
            {
                name = "search_invoices",
                description = "Search the signed-in user's invoices by client name or invoice ID, optionally filtering by status.",
                parameters = new
                {
                    type = "object",
                    properties = new
                    {
                        search = new { type = "string", description = "Optional client name or invoice ID search." },
                        status = new
                        {
                            type = "string",
                            description = "Optional invoice status.",
                            @enum = new[] { "pending", "partiallypaid", "paid", "expired" }
                        },
                        take = new { type = "integer", minimum = 1, maximum = 50 }
                    },
                    required = Array.Empty<string>(),
                    additionalProperties = false
                }
            }
        },
        new
        {
            type = "function",
            function = new
            {
                name = "get_payment_summary",
                description = "Get payment totals grouped by currency for an optional date range, plus a small list of recent matching payments. Use ISO-8601 dates. For a calendar day, pass the date as YYYY-MM-DD.",
                parameters = new
                {
                    type = "object",
                    properties = new
                    {
                        fromDate = new { type = "string", description = "Optional inclusive start date or timestamp in ISO-8601 format." },
                        toDate = new { type = "string", description = "Optional inclusive end date or timestamp in ISO-8601 format." },
                        take = new { type = "integer", minimum = 1, maximum = 50 }
                    },
                    required = Array.Empty<string>(),
                    additionalProperties = false
                }
            }
        },
        new
        {
            type = "function",
            function = new
            {
                name = "get_invoice_details",
                description = "Get one invoice and its payment history by invoice ID. The invoice must belong to the signed-in user.",
                parameters = new
                {
                    type = "object",
                    properties = new
                    {
                        invoiceId = new { type = "string", description = "Invoice GUID." }
                    },
                    required = new[] { "invoiceId" },
                    additionalProperties = false
                }
            }
        }
    ];

    public async Task<AiChatResponse> ChatAsync(
        Guid userId,
        AiChatRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
            throw new ValidationException("A valid signed-in user is required.");

        if (string.IsNullOrWhiteSpace(request.Message))
            throw new ValidationException("Message is required.");

        if (request.Message.Length > 4_000)
            throw new ValidationException("Message must be 4,000 characters or fewer.");

        var messages = new List<Dictionary<string, object?>>
        {
            new()
            {
                ["role"] = "system",
                ["content"] = $"{SystemPrompt}\nCurrent UTC date and time: {DateTimeOffset.UtcNow:O}."
            }
        };

        if (request.History is not null)
        {
            foreach (var item in request.History.TakeLast(8))
            {
                if (item is null || string.IsNullOrWhiteSpace(item.Content))
                    continue;

                if (item.Content.Length > 3_000)
                    continue;

                var role = item.Role?.Trim().ToLowerInvariant();
                if (role is not ("user" or "assistant"))
                    continue;

                messages.Add(new Dictionary<string, object?>
                {
                    ["role"] = role,
                    ["content"] = item.Content
                });
            }
        }

        messages.Add(new Dictionary<string, object?>
        {
            ["role"] = "user",
            ["content"] = request.Message.Trim()
        });

        // Limit the tool loop so a model response cannot create unbounded API work.
        for (var turn = 0; turn < 3; turn++)
        {
            using var completion = await SendCompletionAsync(
                new
                {
                    model = GetModel(),
                    messages,
                    tools = Tools,
                    tool_choice = "auto",
                    temperature = 0.2,
                    max_completion_tokens = 1_200
                },
                cancellationToken);

            var message = GetAssistantMessage(completion.RootElement);
            var content = GetString(message, "content");

            if (!message.TryGetProperty("tool_calls", out var toolCalls) ||
                toolCalls.ValueKind != JsonValueKind.Array ||
                toolCalls.GetArrayLength() == 0)
            {
                if (string.IsNullOrWhiteSpace(content))
                    throw new InvalidOperationException("Groq returned an empty assistant response.");

                return new AiChatResponse(content.Trim(), GetModel());
            }

            messages.Add(new Dictionary<string, object?>
            {
                ["role"] = "assistant",
                ["content"] = content,
                ["tool_calls"] = toolCalls.Clone()
            });

            foreach (var toolCall in toolCalls.EnumerateArray())
            {
                var toolId = GetString(toolCall, "id") ?? Guid.NewGuid().ToString("N");
                var function = toolCall.GetProperty("function");
                var functionName = GetString(function, "name") ?? string.Empty;
                var argumentsJson = GetString(function, "arguments") ?? "{}";

                string result;
                try
                {
                    using var argumentsDocument = JsonDocument.Parse(argumentsJson);
                    var toolResult = await ExecuteToolAsync(
                        userId,
                        functionName,
                        argumentsDocument.RootElement,
                        cancellationToken);
                    result = JsonSerializer.Serialize(toolResult, JsonOptions);
                }
                catch (Exception ex) when (ex is JsonException or FormatException or ValidationException)
                {
                    result = JsonSerializer.Serialize(
                        new { error = "The tool arguments were invalid. Please retry with valid filters." },
                        JsonOptions);
                }

                messages.Add(new Dictionary<string, object?>
                {
                    ["role"] = "tool",
                    ["tool_call_id"] = toolId,
                    ["name"] = functionName,
                    ["content"] = result
                });
            }
        }

        throw new InvalidOperationException(
            "The assistant reached its tool-call limit before producing a final answer.");
    }

    public async Task<AiInvoiceDraftResponse> CreateInvoiceDraftAsync(
        Guid userId,
        AiInvoiceDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
            throw new ValidationException("A valid signed-in user is required.");

        if (string.IsNullOrWhiteSpace(request.Prompt))
            throw new ValidationException("Describe the invoice you want to create.");

        if (request.Prompt.Length > 2_000)
            throw new ValidationException("Invoice description must be 2,000 characters or fewer.");

        var defaultCurrency = NormalizeCurrency(request.Currency);
        if (!string.IsNullOrWhiteSpace(request.Currency) && defaultCurrency is null)
            throw new ValidationException("Currency must be USDC or USDT.");

        var extractionPrompt = $$"""
            Extract a SafeBill invoice draft from the user's description.
            Return a JSON object with exactly these properties:
            {
              "clientRef": string or null,
              "currency": "USDC", "USDT", or null,
              "amount": number or null,
              "memo": string or null
            }

            Rules:
            - Never invent a client name, currency or amount. Use null when absent or unclear.
            - The only supported currencies are USDC and USDT.
            - If the user did not specify a currency and a default currency was supplied,
              use that default: {{defaultCurrency ?? "none"}}.
            - Calculate the total only when the quantity and unit prices are clear.
            - Put a short description in memo, no more than 140 characters.
            - The existing SafeBill invoice model has one total amount and one memo field;
              do not return item arrays, tax fields, due dates or payment addresses.
            - Do not create or save an invoice. This is only a draft extraction.
            """;

        using var completion = await SendCompletionAsync(
            new
            {
                model = GetModel(),
                messages = new object[]
                {
                    new { role = "system", content = extractionPrompt },
                    new { role = "user", content = request.Prompt.Trim() }
                },
                response_format = new { type = "json_object" },
                temperature = 0.1,
                max_completion_tokens = 500
            },
            cancellationToken);

        var content = GetString(
            GetAssistantMessage(completion.RootElement),
            "content");

        if (string.IsNullOrWhiteSpace(content))
            throw new InvalidOperationException("Groq did not return an invoice draft.");

        var extracted = JsonSerializer.Deserialize<InvoiceDraftExtraction>(content, JsonOptions)
            ?? throw new InvalidOperationException("Groq returned an invalid invoice draft.");

        var clientRef = string.IsNullOrWhiteSpace(extracted.ClientRef)
            ? null
            : extracted.ClientRef.Trim();
        if (clientRef is { Length: > 80 })
            clientRef = null;

        var currency = NormalizeCurrency(extracted.Currency) ?? defaultCurrency;
        var amount = extracted.Amount.HasValue && extracted.Amount.Value > 0m
            ? extracted.Amount
            : null;
        var memo = string.IsNullOrWhiteSpace(extracted.Memo)
            ? null
            : extracted.Memo.Trim();

        var memoTooLong = memo is { Length: > 140 };
        if (memoTooLong)
            memo = null;

        var missingFields = new List<string>();
        if (clientRef is null) missingFields.Add("client name");
        if (currency is null) missingFields.Add("currency (USDC or USDT)");
        if (amount is null) missingFields.Add("total amount");
        if (memoTooLong) missingFields.Add("a shorter description (140 characters maximum)");

        var instruction = missingFields.Count > 0
            ? $"Please provide or correct: {string.Join(", ", missingFields)}. This is only a draft; no invoice has been saved."
            : "Review this draft, supply the required LinkId/payment address, and then create the invoice through POST /api/v1/invoices. No invoice has been saved yet.";

        return new AiInvoiceDraftResponse(
            clientRef,
            currency,
            amount,
            memo,
            missingFields,
            instruction);
    }

    private async Task<object> ExecuteToolAsync(
        Guid userId,
        string functionName,
        JsonElement arguments,
        CancellationToken cancellationToken)
    {
        return functionName switch
        {
            "get_financial_overview" => await GetFinancialOverviewAsync(userId, cancellationToken),
            "search_invoices" => await SearchInvoicesAsync(userId, arguments, cancellationToken),
            "get_payment_summary" => await GetPaymentSummaryAsync(userId, arguments, cancellationToken),
            "get_invoice_details" => await GetInvoiceDetailsAsync(userId, arguments, cancellationToken),
            _ => new { error = "Unknown tool." }
        };
    }

    private async Task<object> GetFinancialOverviewAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var rows = await db.Invoices
            .AsNoTracking()
            .Where(invoice => invoice.UserId == userId)
            .Select(invoice => new
            {
                invoice.Currency,
                invoice.Amount,
                invoice.AmountPaid,
                invoice.Status
            })
            .ToListAsync(cancellationToken);

        var byCurrency = rows
            .GroupBy(row => row.Currency)
            .Select(group => new
            {
                currency = group.Key,
                invoiceCount = group.Count(),
                totalInvoiced = group.Sum(row => row.Amount),
                totalReceived = group.Sum(row => row.AmountPaid),
                outstanding = group.Sum(row => Math.Max(row.Amount - row.AmountPaid, 0m))
            })
            .ToList();

        var byStatus = rows
            .GroupBy(row => row.Status.ToString().ToLowerInvariant())
            .Select(group => new { status = group.Key, count = group.Count() })
            .ToList();

        return new
        {
            invoiceCount = rows.Count,
            byCurrency,
            byStatus,
            asOfUtc = DateTimeOffset.UtcNow
        };
    }

    private async Task<object> SearchInvoicesAsync(
        Guid userId,
        JsonElement arguments,
        CancellationToken cancellationToken)
    {
        IQueryable<Invoice> query = db.Invoices
            .AsNoTracking()
            .Where(invoice => invoice.UserId == userId);

        var search = GetString(arguments, "search");
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(invoice =>
                invoice.ClientRef.ToLower().Contains(term) ||
                invoice.Id.ToString().ToLower().Contains(term));
        }

        var status = GetString(arguments, "status");
        if (!string.IsNullOrWhiteSpace(status) &&
            Enum.TryParse<InvoiceStatus>(status, true, out var parsedStatus))
        {
            query = query.Where(invoice => invoice.Status == parsedStatus);
        }

        var take = Math.Clamp(GetInt32(arguments, "take") ?? 20, 1, 50);
        var rows = await query
            .OrderByDescending(invoice => invoice.CreatedAt)
            .Take(take)
            .Select(invoice => new
            {
                invoiceId = invoice.Id,
                invoice.ClientRef,
                invoice.Currency,
                invoice.Amount,
                invoice.AmountPaid,
                invoice.Status,
                invoice.Memo,
                invoice.CreatedAt,
                invoice.PaidAt
            })
            .ToListAsync(cancellationToken);

        var invoices = rows.Select(invoice => new
        {
            invoice.invoiceId,
            invoice.ClientRef,
            invoice.Currency,
            invoice.Amount,
            invoice.AmountPaid,
            outstanding = Math.Max(invoice.Amount - invoice.AmountPaid, 0m),
            status = invoice.Status.ToString().ToLowerInvariant(),
            invoice.Memo,
            invoice.CreatedAt,
            invoice.PaidAt
        }).ToList();

        return new { count = invoices.Count, invoices };
    }

    private async Task<object> GetPaymentSummaryAsync(
        Guid userId,
        JsonElement arguments,
        CancellationToken cancellationToken)
    {
        var fromDate = ParseDate(arguments, "fromDate", endDateExclusive: false);
        var toDate = ParseDate(arguments, "toDate", endDateExclusive: true);

        if (fromDate is { } start && toDate is { } end && start >= end)
            throw new ValidationException("The payment date range is invalid.");

        var query =
            from payment in db.PaymentEvents.AsNoTracking()
            join invoice in db.Invoices.AsNoTracking()
                on payment.InvoiceId equals invoice.Id
            where invoice.UserId == userId
            select new
            {
                paymentId = payment.Id,
                payment.Amount,
                payment.TxHash,
                payment.BlockNumber,
                payment.DetectedAt,
                invoice.Currency,
                invoice.ClientRef,
                invoiceId = invoice.Id
            };

        if (fromDate.HasValue)
            query = query.Where(payment => payment.DetectedAt >= fromDate.Value);

        if (toDate.HasValue)
            query = query.Where(payment => payment.DetectedAt < toDate.Value);

        var totals = await query
            .GroupBy(payment => payment.Currency)
            .Select(group => new
            {
                currency = group.Key,
                paymentCount = group.Count(),
                totalReceived = group.Sum(payment => payment.Amount)
            })
            .ToListAsync(cancellationToken);

        var take = Math.Clamp(GetInt32(arguments, "take") ?? 20, 1, 50);
        var recent = await query
            .OrderByDescending(payment => payment.DetectedAt)
            .Take(take)
            .Select(payment => new
            {
                paymentId = payment.paymentId,
                payment.ClientRef,
                payment.Currency,
                payment.Amount,
                payment.DetectedAt,
                payment.TxHash,
                payment.BlockNumber,
                payment.invoiceId
            })
            .ToListAsync(cancellationToken);

        return new
        {
            fromDateUtc = fromDate,
            toDateUtcExclusive = toDate,
            totals,
            recentPayments = recent
        };
    }

    private async Task<object> GetInvoiceDetailsAsync(
        Guid userId,
        JsonElement arguments,
        CancellationToken cancellationToken)
    {
        var invoiceIdText = GetString(arguments, "invoiceId");
        if (!Guid.TryParse(invoiceIdText, out var invoiceId))
            return new { error = "A valid invoice ID is required." };

        var invoice = await db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(
                item => item.Id == invoiceId && item.UserId == userId,
                cancellationToken);

        if (invoice is null)
            return new { error = "Invoice not found." };

        var invoiceDetails = new
        {
            invoice.Id,
            invoice.ClientRef,
            invoice.Currency,
            invoice.Amount,
            invoice.AmountPaid,
            outstanding = Math.Max(invoice.Amount - invoice.AmountPaid, 0m),
            status = invoice.Status.ToString().ToLowerInvariant(),
            invoice.LinkId,
            invoice.Memo,
            invoice.CreatedAt,
            invoice.PaidAt
        };

        var payments = await db.PaymentEvents
            .AsNoTracking()
            .Where(payment => payment.InvoiceId == invoiceId)
            .OrderByDescending(payment => payment.DetectedAt)
            .Select(payment => new
            {
                payment.Id,
                payment.Amount,
                payment.TxHash,
                payment.BlockNumber,
                payment.DetectedAt
            })
            .ToListAsync(cancellationToken);

        return new { invoice = invoiceDetails, payments };
    }

    private async Task<JsonDocument> SendCompletionAsync(
        object requestBody,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
            throw new InvalidOperationException(
                "Groq API key is not configured. Set the Groq__ApiKey environment variable.");

        var baseUrl = string.IsNullOrWhiteSpace(_options.BaseUrl)
            ? "https://api.groq.com/openai/v1"
            : _options.BaseUrl.TrimEnd('/');

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl}/chat/completions");

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", _options.ApiKey);
        request.Content = new StringContent(
            JsonSerializer.Serialize(requestBody, JsonOptions),
            Encoding.UTF8,
            "application/json");

        using var response = await httpClient.SendAsync(
            request,
            HttpCompletionOption.ResponseHeadersRead,
            cancellationToken);

        var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogError(
                "Groq request failed with status {StatusCode}. Response: {ResponseBody}",
                (int)response.StatusCode,
                responseBody.Length > 1_000 ? responseBody[..1_000] : responseBody);

            throw new HttpRequestException(
                "The AI provider could not complete the request.",
                null,
                response.StatusCode);
        }

        try
        {
            return JsonDocument.Parse(responseBody);
        }
        catch (JsonException ex)
        {
            logger.LogError(ex, "Groq returned a response that was not valid JSON.");
            throw new InvalidOperationException("The AI provider returned an invalid response.", ex);
        }
    }

    private string GetModel() =>
        string.IsNullOrWhiteSpace(_options.Model)
            ? "openai/gpt-oss-20b"
            : _options.Model.Trim();

    private static JsonElement GetAssistantMessage(JsonElement root)
    {
        if (!root.TryGetProperty("choices", out var choices) ||
            choices.ValueKind != JsonValueKind.Array ||
            choices.GetArrayLength() == 0)
        {
            throw new InvalidOperationException("Groq returned no completion choices.");
        }

        return choices[0].GetProperty("message");
    }

    private static string? GetString(JsonElement element, string propertyName)
    {
        return element.ValueKind == JsonValueKind.Object &&
               element.TryGetProperty(propertyName, out var property) &&
               property.ValueKind == JsonValueKind.String
            ? property.GetString()
            : null;
    }

    private static int? GetInt32(JsonElement element, string propertyName)
    {
        return element.ValueKind == JsonValueKind.Object &&
               element.TryGetProperty(propertyName, out var property) &&
               property.TryGetInt32(out var value)
            ? value
            : null;
    }

    private static DateTimeOffset? ParseDate(
        JsonElement arguments,
        string propertyName,
        bool endDateExclusive)
    {
        var value = GetString(arguments, propertyName);
        if (string.IsNullOrWhiteSpace(value))
            return null;

        if (!DateTimeOffset.TryParse(
                value,
                CultureInfo.InvariantCulture,
                DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal,
                out var parsed))
        {
            throw new ValidationException($"{propertyName} must be an ISO-8601 date or timestamp.");
        }

        // Treat a date-only end value as inclusive by moving the exclusive bound
        // to midnight on the following day. Timestamp end values remain exact.
        if (endDateExclusive && value.Trim().Length == 10)
        {
            var nextDayUtc = DateTime.SpecifyKind(
                parsed.UtcDateTime.Date.AddDays(1),
                DateTimeKind.Utc);
            return new DateTimeOffset(nextDayUtc);
        }

        return parsed;
    }

    private static string? NormalizeCurrency(string? currency)
    {
        if (string.IsNullOrWhiteSpace(currency))
            return null;

        var normalized = currency.Trim().ToUpperInvariant();
        return AllowedCurrencies.Contains(normalized) ? normalized : null;
    }

    private sealed class InvoiceDraftExtraction
    {
        public string? ClientRef { get; set; }
        public string? Currency { get; set; }
        public decimal? Amount { get; set; }
        public string? Memo { get; set; }
    }
}
