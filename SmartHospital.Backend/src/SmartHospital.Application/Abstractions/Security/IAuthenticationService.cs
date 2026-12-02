namespace SmartHospital.Application.Abstractions.Security;
public sealed record SignInResult(
    string AccessToken, DateTimeOffset ExpiresAt,
    string FullName, string Email, IReadOnlyList<string> Roles);
public interface IAuthenticationService
{
    Task<SignInResult?> SignInAsync(string email, string password,
        CancellationToken cancellationToken = default);
}