namespace SafeBill.Application.Features.Authentication.Interfaces;

public interface IWalletSignatureVerifier
{
    /// <summary>
    /// Recovers the Ethereum address that produced <paramref name="signature"/>
    /// over <paramref name="message"/>. Returns null if the signature is malformed.
    /// </summary>
    string? RecoverAddress(string message, string signature);
}