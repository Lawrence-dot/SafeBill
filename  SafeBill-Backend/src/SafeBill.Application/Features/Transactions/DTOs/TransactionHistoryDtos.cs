namespace SafeBill.Application.Features.Transactions.DTOs;

public class TransactionHistoryRequest
{
    public string? Direction { get; set; }

    public string? Status { get; set; }

    public string? Search { get; set; }

    public DateTimeOffset? From { get; set; }

    public DateTimeOffset? To { get; set; }

    public int Page { get; set; } = 1;

    public int PageSize { get; set; } = 20;
}

public class TransactionHistoryItemDto
{
    public Guid Id { get; set; }

    public string Direction { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public decimal GrossAmount { get; set; }

    public decimal FeeAmount { get; set; }

    public decimal NetAmount { get; set; }

    public string Currency { get; set; } = "USDC";

    public string? Reference { get; set; }

    public string? TransactionHash { get; set; }

    public string? RecipientAddress { get; set; }

    public int ChainId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}

public class TransactionHistoryResponse
{
    public List<TransactionHistoryItemDto> Transactions { get; set; } = [];

    public int Page { get; set; }

    public int PageSize { get; set; }

    public int TotalCount { get; set; }

    public int TotalPages { get; set; }
}