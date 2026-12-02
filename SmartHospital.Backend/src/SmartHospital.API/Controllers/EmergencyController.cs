using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartHospital.Application.Scheduling;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Application.Security;
namespace SmartHospital.API.Controllers;
[ApiController,Authorize,Route("api/emergency")]
public sealed class EmergencyController(IEmergencyWorkflow workflow,IUnitOfWork unit):ControllerBase
{
 [HttpGet] public Task<object> List(CancellationToken ct)=>workflow.List(ct);
 [HttpPost("arrival"),Authorize(Roles=StaffRoles.PatientRegistration)]
 public async Task<IActionResult> Arrival(EmergencyArrival input,CancellationToken ct)
 {
  await using var tx=await unit.BeginTransactionAsync(ct);
  var id=await workflow.QueueArrival(input.PatientId,input.ChiefComplaint,ct);
  await unit.SaveChangesAsync(ct);await tx.CommitAsync(ct);await workflow.PublishArrival(id,ct);return Ok(new{id});
 }
 [HttpGet("referrals"),Authorize(Roles=StaffRoles.PatientReaders)] public Task<object> Referrals(CancellationToken ct)=>workflow.Referrals(ct);
 [HttpGet("tasks"),Authorize(Roles=StaffRoles.Nurse)] public Task<object> Tasks(CancellationToken ct)=>workflow.Tasks(ct);
 [HttpPost("{id:guid}/claim"),Authorize(Roles=StaffRoles.Nurse)] public Task<object> Claim(Guid id,CancellationToken ct)=>workflow.Claim(id,ct);
 [HttpPost("{id:guid}/assessment"),Authorize(Roles=StaffRoles.Nurse)] public Task<object> Assess(Guid id,NursingAssessment input,CancellationToken ct)=>workflow.Assess(id,input,ct);
 [HttpPost("{id:guid}/refer"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> Refer(Guid id,EmergencyReferral input,CancellationToken ct)=>workflow.Refer(id,input,ct);
 [HttpGet("beds/{departmentId:guid}"),Authorize(Roles=StaffRoles.Doctor+","+StaffRoles.Nurse)] public Task<object> Beds(Guid departmentId,CancellationToken ct)=>workflow.Beds(departmentId,ct);
 [HttpPost("{id:guid}/reassessment"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> Reassessment(Guid id,ReassessmentInput input,CancellationToken ct)=>workflow.RequestReassessment(id,input,ct);
 [HttpPost("{id:guid}/reassessment/claim"),Authorize(Roles=StaffRoles.Nurse)] public Task<object> ClaimReassessment(Guid id,CancellationToken ct)=>workflow.ClaimReassessment(id,ct);
 [HttpGet("{id:guid}/assessments")] public Task<object> Assessments(Guid id,CancellationToken ct)=>workflow.Assessments(id,ct);
 [HttpPost("{id:guid}/report"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> CreateReport(Guid id,ClinicalReportInput input,CancellationToken ct)=>workflow.CreateReport(id,input,ct);
 [HttpGet("{id:guid}/report")] public Task<object> Report(Guid id,CancellationToken ct)=>workflow.Report(id,ct);
 [HttpPost("{id:guid}/allocate"),Authorize(Roles=StaffRoles.Nurse)] public Task<object> Allocate(Guid id,AllocateEmergencyBed input,CancellationToken ct)=>workflow.AllocateBed(id,input,ct);
 [HttpPost("{id:guid}/conditions"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> Conditions(Guid id,ConditionSectionsInput input,CancellationToken ct)=>workflow.AddConditions(id,input,ct);
 [HttpPost("{id:guid}/progress"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> Progress(Guid id,ProgressInput input,CancellationToken ct)=>workflow.AddProgress(id,input,ct);
 [HttpPost("{id:guid}/images"),Authorize(Roles=StaffRoles.Doctor),RequestSizeLimit(6*1024*1024)]
 public async Task<object> Upload(Guid id,IFormFile file,[FromForm]Guid? progressId,[FromForm]string? section,[FromForm]int? conditionNumber,CancellationToken ct)
 {
  if(file.Length<8||file.Length>5*1024*1024)throw new SmartHospital.Application.Staff.StaffDirectoryRuleException("Image must be at most 5 MB.");
  using var stream=new MemoryStream();await file.CopyToAsync(stream,ct);
  return await workflow.UploadImage(id,new(file.FileName,file.ContentType,stream.ToArray(),progressId,section,conditionNumber),ct);
 }
 [HttpGet("{id:guid}/images/{imageId:guid}")]
 public async Task<IActionResult> Image(Guid id,Guid imageId,CancellationToken ct)
 {
  var image=await workflow.DownloadImage(id,imageId,ct);
  Response.Headers.CacheControl="no-store";Response.Headers["X-Content-Type-Options"]="nosniff";
  return File(image.Content,image.ContentType,image.FileName);
 }
 [HttpPost("{id:guid}/report/discharge"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> DischargeReport(Guid id,EmergencyDischarge input,CancellationToken ct)=>workflow.DischargeReport(id,input,ct);
 [HttpGet("admissions")] public Task<object> Admissions([FromQuery]bool discharged,CancellationToken ct)=>workflow.Admissions(discharged,ct);
 [HttpPost("admissions/{id:guid}/discharge"),Authorize(Roles=StaffRoles.Doctor)] public Task<object> Discharge(Guid id,EmergencyDischarge input,CancellationToken ct)=>workflow.Discharge(id,input,ct);
}
