namespace SmartHospital.Application.Abstractions.Security;
public interface ICurrentUser
{
    Guid? Id { get; }
    bool IsInRole(string role);
}