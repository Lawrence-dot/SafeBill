namespace SafeBill.Application.Features.AI.DTOs;

public sealed record AiChatMessage(string Role, string Content);

public sealed record AiChatRequest(
    string Message,
    IReadOnlyList<AiChatMessage>? History = null);

public sealed record AiChatResponse(
    string Reply,
    string Model);

public sealed record AiInvoiceDraftRequest(
    string Prompt,
    string? Currency = null);

public sealed record AiInvoiceDraftResponse(
    string? ClientRef,
    string? Currency,
    decimal? Amount,
    string? Memo,
    IReadOnlyList<string> MissingFields,
    string Instruction);
