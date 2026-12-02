using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;
using SmartHospital.Application.Patients;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using SmartHospital.API;
using SmartHospital.Application.Abstractions.Security;
using SmartHospital.Application.Behaviors;
using SmartHospital.Application.Diagnostics;
using SmartHospital.Application.Staff;
using SmartHospital.Application.Scheduling;
using SmartHospital.Infrastructure;
using SmartHospital.Infrastructure.Identity;
using SmartHospital.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);
if (builder.Environment.IsDevelopment())
    builder.Configuration.AddJsonFile("appsettings.Development.local.json", optional: true, reloadOnChange: false);

var signingKey = builder.Configuration["Jwt:SigningKey"];
if (string.IsNullOrWhiteSpace(signingKey) || Encoding.UTF8.GetByteCount(signingKey) < 32)
    throw new InvalidOperationException("Configure Jwt:SigningKey with at least 32 bytes (local development file or environment variable).");

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT"
    });
    o.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { new OpenApiSecurityScheme { Reference = new OpenApiReference
            { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() }
    });
});
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
builder.Services.AddMediatR(config =>
{
    config.RegisterServicesFromAssembly(typeof(GetSystemStatusQuery).Assembly);
    config.AddOpenBehavior(typeof(ValidationBehavior<,>));
});
builder.Services.AddValidatorsFromAssembly(typeof(GetSystemStatusQuery).Assembly);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddSignalR();
builder.Services.AddScoped<INotificationBroadcaster, SignalRNotificationBroadcaster>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(15),
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if(ctx.HttpContext.Request.Path.StartsWithSegments("/hubs/hospital")
                    && ctx.Request.Query.TryGetValue("access_token",out var token))
                    ctx.Token=token;
                return Task.CompletedTask;
            },
            OnTokenValidated = async context =>
            {
                var userId = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var users = context.HttpContext.RequestServices.GetRequiredService<UserManager<HospitalUser>>();
                if (!Guid.TryParse(userId, out var id))
                {
                    context.Fail("Invalid user.");
                    return;
                }
                var user = await users.FindByIdAsync(id.ToString());
                if (user is null || !user.IsActive ||
                    context.Principal?.FindFirstValue("security_stamp") != await users.GetSecurityStampAsync(user))
                {
                    context.Fail("Invalid or disabled account.");
                    return;
                }

                var actualRoles = (await users.GetRolesAsync(user)).OrderBy(x => x).ToArray();
                var tokenRoles = context.Principal!.FindAll(ClaimTypes.Role).Select(x => x.Value).OrderBy(x => x).ToArray();
                if (!actualRoles.SequenceEqual(tokenRoles)) context.Fail("Staff permissions have changed.");
            }
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 6,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});
builder.Services.AddCors(options => options.AddPolicy("ReactFrontend", policy =>
    policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
        .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();
app.UseExceptionHandler(handler => handler.Run(async context =>
{
    var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    if (exception is PatientPossibleDuplicateException possibleDuplicates)
    {
        await Results.Json(new
        {
            code = "PossibleDuplicate",
            message = "Possible patient matches found. Review matches before overriding.",
            matches = possibleDuplicates.Matches
        }, statusCode: StatusCodes.Status409Conflict).ExecuteAsync(context);
        return;
    }

    static bool IsSqlDeadlock(Exception? error)
    {
        for (var inner = error; inner is not null; inner = inner.InnerException)
            if (inner is SqlException { Number: 1205 }) return true;
        return false;
    }
    var status = exception switch
    {
        ValidationException => StatusCodes.Status400BadRequest,
        KeyNotFoundException => StatusCodes.Status404NotFound,
        UnauthorizedAccessException => StatusCodes.Status403Forbidden,
        PatientEditConflictException => StatusCodes.Status409Conflict,
        StaffDirectoryConflictException => StatusCodes.Status409Conflict,
        StaffDirectoryRuleException => StatusCodes.Status400BadRequest,
        DbUpdateConcurrencyException => StatusCodes.Status409Conflict,
        DbUpdateException => StatusCodes.Status409Conflict,
        _ when IsSqlDeadlock(exception) => StatusCodes.Status409Conflict,
        _ => StatusCodes.Status500InternalServerError
    };
    await Results.Problem(
        title: status switch
        {
            400 => "Validation failed",
            403 => "Forbidden",
            404 => "Not found",
            409 => "A record changed or conflicts with an existing entry.",
            _ => "Unexpected error"
        },
        detail: exception is ValidationException validation
            ? string.Join("; ", validation.Errors.Select(error => error.ErrorMessage))
            : exception is StaffDirectoryRuleException or StaffDirectoryConflictException
                ? exception.Message
                : null,
        statusCode: status).ExecuteAsync(context);
}));
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    await DevelopmentStaffSeeder.SeedAsync(app.Services, app.Configuration);
    await DevelopmentFacilitySeeder.SeedAsync(app.Services);
}

app.UseCors("ReactFrontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
#if DEBUG
app.MapDevelopmentQuickLogin();
#endif
app.MapHub<HospitalNotificationHub>("/hubs/hospital");
app.MapGet("/api/system/status", async (ISender mediator, CancellationToken cancellationToken)
    => Results.Ok(await mediator.Send(new GetSystemStatusQuery(), cancellationToken)))
    .WithName("GetSystemStatus").WithTags("System");

app.Run();
public partial class Program { }
