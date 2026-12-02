#if DEBUG
using System.Net;
using Microsoft.AspNetCore.Identity;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Infrastructure.Identity;

namespace SmartHospital.API;

internal static class DevelopmentQuickLogin
{
    private static readonly string[] Roles = ["Admin", "Doctor", "Nurse"];

    public static void MapDevelopmentQuickLogin(this WebApplication app)
    {
        if (!app.Environment.IsDevelopment() ||
            !app.Configuration.GetValue<bool>("DevelopmentQuickLogin:Enabled"))
            return;

        app.MapPost("/api/auth/dev-login", async (
            QuickLoginRequest request, HttpContext context, IConfiguration configuration,
            UserManager<HospitalUser> users, IAuthenticationService authentication,
            CancellationToken ct) =>
        {
            var ip = context.Connection.RemoteIpAddress;
            if (ip is null || !IPAddress.IsLoopback(ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip))
                return Results.NotFound();
            var origin = context.Request.Headers.Origin.ToString();
            if (origin is not ("http://localhost:5173" or "http://127.0.0.1:5173") ||
                context.Request.Headers["X-Development-Login"].ToString() != "1")
                return Results.StatusCode(403);
            if (!Roles.Contains(request.Role, StringComparer.Ordinal))
                return Results.BadRequest(new { message = "Unsupported test role." });

            var account = configuration.GetSection("DevStaffAccounts").GetChildren()
                .FirstOrDefault(x => x["Role"] == request.Role);
            var email = account?["Email"];
            var password = account?["Password"];
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                return Results.NotFound();

            var user = await users.FindByEmailAsync(email);
            if (user is null || !user.IsActive ||
                !(await users.GetRolesAsync(user)).SequenceEqual(new[] { request.Role }))
                return Results.Unauthorized();

            var result = await authentication.SignInAsync(email, password, ct);
            return result is null || !result.Roles.SequenceEqual(new[] { request.Role })
                ? Results.Unauthorized() : Results.Ok(result);
        }).AllowAnonymous().RequireRateLimiting("login").ExcludeFromDescription();
    }
    private sealed record QuickLoginRequest(string Role);
}
#endif
