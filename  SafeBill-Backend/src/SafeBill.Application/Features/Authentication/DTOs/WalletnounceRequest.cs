namespace SafeBill.Application.Features.Authentication.DTOs;

public record WalletNonceRequest(string Address);

public record WalletNonceResponse(string Message, DateTimeOffset ExpiresAt);

public record WalletVerifyRequest(string Address, string Signature);

public record WalletVerifyResponse(string AccessToken, Guid UserId, string Address);