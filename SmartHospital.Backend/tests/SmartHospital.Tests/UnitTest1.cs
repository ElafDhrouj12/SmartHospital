using SmartHospital.Application.Diagnostics;

namespace SmartHospital.Tests;

public sealed class FoundationTests
{
    [Fact]
    public async Task SystemStatusHandler_ReturnsHealthyResponse()
    {
        var handler = new GetSystemStatusQueryHandler();
        var response = await handler.Handle(new GetSystemStatusQuery(), CancellationToken.None);
        Assert.Equal("SmartHospital.API", response.Service);
        Assert.Equal("ok", response.Status);
    }
}