using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using SmartHospital.Application.Scheduling;

namespace SmartHospital.API;

[Authorize]
public sealed class HospitalNotificationHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        var id=Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        if(Guid.TryParse(id,out var userId))
            await Groups.AddToGroupAsync(Context.ConnectionId,$"user:{userId:D}");
        await base.OnConnectedAsync();
    }
}

public sealed class SignalRNotificationBroadcaster(
    IHubContext<HospitalNotificationHub> hub) : INotificationBroadcaster
{
    public async Task BroadcastAsync(IReadOnlyList<NotificationDto> notifications,CancellationToken ct)
    {
        foreach(var item in notifications)
            await hub.Clients.Group($"user:{item.RecipientUserId:D}")
                .SendCoreAsync("HospitalNotification",new object[]{item},ct);
    }
}
