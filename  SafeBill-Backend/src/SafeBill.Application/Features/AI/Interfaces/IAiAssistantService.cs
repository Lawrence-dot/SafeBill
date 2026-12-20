using SafeBill.Application.Features.AI.DTOs;

namespace SafeBill.Application.Features.AI.Interfaces;

public interface IAiAssistantService
{
    Task<AiChatResponse> ChatAsync(
        Guid userId,
        AiChatRequest request,
        CancellationToken cancellationToken = default);

    Task<AiInvoiceDraftResponse> CreateInvoiceDraftAsync(
        Guid userId,
        AiInvoiceDraftRequest request,
        CancellationToken cancellationToken = default);
}
