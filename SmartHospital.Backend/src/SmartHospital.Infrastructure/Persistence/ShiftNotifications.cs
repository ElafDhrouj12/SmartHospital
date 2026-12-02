using Microsoft.Extensions.Logging;
using SmartHospital.Application.Scheduling;
using SmartHospital.Domain.Entities;
namespace SmartHospital.Infrastructure.Persistence;
internal static class ShiftNotifications
{
 public static HospitalNotification Queue(HospitalDbContext db,Guid userId,Guid shiftId,int day,TimeOnly start,TimeOnly end,string? department=null,string? doctor=null,string action="Added")
 {
  var text=$"{(DayOfWeek)day}: {start:HH:mm} - {end:HH:mm} UTC";
  if(department!=null)text+=$". Department: {department}";
  if(doctor!=null)text+=$". Supervising doctor: {doctor}";
  var notice=new HospitalNotification{RecipientUserId=userId,Type="WorkSchedule"+action,Title=action=="Added"?"New work schedule":action=="Removed"?"Work shift removed":"Work schedule updated",Message=text,TargetPath="/profile",RelatedEntityId=shiftId};
  db.HospitalNotifications.Add(notice);return notice;
 }
 public static async Task Publish(INotificationBroadcaster broadcaster,ILogger logger,HospitalNotification n,CancellationToken ct)
 {
  try{await broadcaster.BroadcastAsync([new NotificationDto(n.Id,n.RecipientUserId,n.Type,n.Title,n.Message,n.TargetPath,n.RelatedEntityId,n.IsRead,n.CreatedAtUtc)],ct);}
  catch(Exception e){logger.LogWarning(e,"Work schedule notification saved; live delivery failed.");}
 }
}
