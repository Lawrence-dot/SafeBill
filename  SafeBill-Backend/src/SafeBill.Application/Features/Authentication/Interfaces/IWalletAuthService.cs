using SafeBill.Application.Features.Authentication.DTOs;

namespace SafeBill.Application.Features.Authentication.Interfaces;

public interface IWalletAuthService
{
    Task<WalletNonceResponse> RequestNonceAsync(
        string address,
        CancellationToken cancellationToken = default);

    Task<WalletVerifyResponse> VerifyAsync(
        string address,
        string signature,
        CancellationToken cancellationToken = default);
}