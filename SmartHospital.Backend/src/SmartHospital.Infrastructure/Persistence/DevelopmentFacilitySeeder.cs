using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartHospital.Domain.Entities;

namespace SmartHospital.Infrastructure.Persistence;

/// <summary>Idempotent fictional inventory. Invoke only in the Development environment.</summary>
public static class DevelopmentFacilitySeeder
{
    public static async Task SeedAsync(IServiceProvider provider,CancellationToken ct=default)
    {
        using var scope=provider.CreateScope();
        var db=scope.ServiceProvider.GetRequiredService<HospitalDbContext>();

        (string Name,string Description)[] definitions=[
            ("DEMO - Emergency","Fictional emergency department for development testing"),
            ("DEMO - General Medicine","Fictional outpatient and general medicine ward"),
            ("DEMO - Surgery","Fictional surgical department; no real surgical cases"),
            ("DEMO - Pediatrics","Fictional pediatric department for UI demonstration")
        ];
        foreach(var (name,description) in definitions)
        {
            if(!await db.Departments.IgnoreQueryFilters().AnyAsync(d=>d.Name==name,ct))
                db.Departments.Add(new Department{Name=name,Description=description,IsActive=true});
        }
        await db.SaveChangesAsync(ct);

        (string Department,string Room,int Capacity)[] rooms=[
            ("DEMO - Emergency","ER-01",3),
            ("DEMO - Emergency","ER-02",2),
            ("DEMO - General Medicine","GM-101",3),
            ("DEMO - General Medicine","GM-102",2),
            ("DEMO - Surgery","SUR-201",3),
            ("DEMO - Pediatrics","PED-301",3)
        ];
        foreach(var (departmentName,roomName,capacity) in rooms)
        {
            var department=await db.Departments.FirstOrDefaultAsync(x=>x.Name==departmentName,ct);
            if(department is null) continue; // An Admin may have archived a demo department.
            if(!await db.Rooms.IgnoreQueryFilters().AnyAsync(r=>r.DepartmentId==department.Id&&r.Name==roomName,ct))
                db.Rooms.Add(new Room{DepartmentId=department.Id,Name=roomName,Capacity=capacity,IsSuite=roomName=="GM-102"});
        }
        await db.SaveChangesAsync(ct);
        foreach(var (_,roomName,capacity) in rooms)
        {
            var room=await db.Rooms.FirstOrDefaultAsync(x=>x.Name==roomName,ct);
            if(room is null) continue; // Never restore an Admin-deleted demo room or its beds.
            for(var index=1;index<=capacity;index++)
            {
                var label=$"BED-{index:00}";
                if(await db.Beds.IgnoreQueryFilters().AnyAsync(b=>b.RoomId==room.Id&&b.Label==label,ct))continue;
                // An unoccupied fictional bed is never marked Occupied without an Admission.
                var maintenance=roomName=="SUR-201"&&index==3;
                db.Beds.Add(new Bed{RoomId=room.Id,Label=label,Status=maintenance?"Maintenance":"Available"});
            }
        }
        await db.SaveChangesAsync(ct);
    }
}
