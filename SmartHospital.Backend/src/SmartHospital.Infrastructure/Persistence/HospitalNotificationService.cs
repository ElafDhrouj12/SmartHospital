using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Security;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

/// <summary>
/// Persist a notification before attempting best-effort SignalR delivery.
/// EmergencyCaseCreated can call NotifyAdmins after case commit in a future emergency handler.
/// </summary>
public sealed class HospitalNotificationService(HospitalDbContext db,
    INotificationBroadcaster broadcaster,ILogger<HospitalNotificationService> logger)
    : IHospitalNotificationService
{
    public async Task NotifyUser(Guid recipient,string type,string title,string message,
        string? path,Guid? relatedId,CancellationToken ct)
    {
        if(!await db.Users.AnyAsync(x=>x.Id==recipient&&x.IsActive,ct))return;
        var item=new HospitalNotification{RecipientUserId=recipient,Type=type,Title=title,
            Message=message,TargetPath=path,RelatedEntityId=relatedId};
        db.HospitalNotifications.Add(item);
        await db.SaveChangesAsync(ct);
        await Push([item],ct);
    }
    public async Task NotifyAdmins(string type,string title,string message,string? path,
        Guid? relatedId,Guid? excludeId,CancellationToken ct)
    {
        var role=await db.Roles.AsNoTracking().SingleAsync(x=>x.Name==StaffRoles.Admin,ct);
        var ids=await (from user in db.Users join link in db.UserRoles on user.Id equals link.UserId
            where user.IsActive && link.RoleId==role.Id && user.Id!=excludeId
            select user.Id).Distinct().ToListAsync(ct);
        var items=ids.Select(id=>new HospitalNotification{RecipientUserId=id,Type=type,
            Title=title,Message=message,TargetPath=path,RelatedEntityId=relatedId}).ToArray();
        db.HospitalNotifications.AddRange(items);
        await db.SaveChangesAsync(ct);
        await Push(items,ct);
    }
    private async Task Push(IReadOnlyList<HospitalNotification> items,CancellationToken ct)
    {
        var notifications=items.Select(x=>new NotificationDto(x.Id,x.RecipientUserId,x.Type,
            x.Title,x.Message,x.TargetPath,x.RelatedEntityId,x.IsRead,x.CreatedAtUtc)).ToArray();
        try{await broadcaster.BroadcastAsync(notifications,ct);}
        catch(Exception e){logger.LogWarning(e,"Live notifications unavailable; records remain saved.");}
    }
}
