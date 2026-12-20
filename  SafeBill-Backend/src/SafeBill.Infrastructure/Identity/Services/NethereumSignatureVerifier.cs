using Nethereum.Signer;
using SafeBill.Application.Features.Authentication.Interfaces;

namespace SafeBill.Infrastructure.Identity.Services;

public class NethereumSignatureVerifier : IWalletSignatureVerifier
{
    private static readonly EthereumMessageSigner Signer = new();

    public string? RecoverAddress(string message, string signature)
    {
        try
        {
            return Signer.EncodeUTF8AndEcRecover(message, signature);
        }
        catch
        {
            return null;
        }
    }
}