namespace SmartHospital.Application.Security;
public static class StaffRoles
{
    public const string Admin = "Admin";
    public const string Receptionist = "Receptionist";
    public const string Doctor = "Doctor";
    public const string Nurse = "Nurse";
    public const string PatientRegistration = Doctor + "," + Nurse + "," + Receptionist;
    public const string PatientReaders = Admin + "," + Receptionist + "," + Doctor + "," + Nurse;
    public const string PatientEditors = Admin + "," + Doctor + "," + Nurse;
    public const string PatientArchivists = Admin;
}