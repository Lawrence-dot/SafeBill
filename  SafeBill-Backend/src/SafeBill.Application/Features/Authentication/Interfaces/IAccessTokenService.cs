using SafeBill.Application.Features.Authentication.DTOs;

namespace SafeBill.Application.Features.Authentication.Interfaces;

public interface IAccessTokenService
{
  AccessTokenResult GenerateToken(
    Guid userId,
    string email,
    string fullName,
    string userType,
    IList<string> roles);
}