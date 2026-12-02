$ErrorActionPreference='Stop'
$cfg=Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) 'src\SmartHospital.API\appsettings.Development.local.json') -Raw|ConvertFrom-Json
$seedAdmin=$cfg.DevStaffAccounts|Where-Object Role -eq 'Admin'|Select-Object -First 1
$seedDoctor=$cfg.DevStaffAccounts|Where-Object Role -eq 'Doctor'|Select-Object -First 1
$tag=[guid]::NewGuid().ToString('N').Substring(0,9)
$email="qa-phase2-$tag@smarthospital.local"
$pass='DemoSecure!123456'
$base='http://localhost:5128'
$tokens=@{}
$count=0
function Api($verb,$path,$role,$body=$null) {
  $headers=@{}
  if($role -and $tokens.ContainsKey($role)){$headers.Authorization="Bearer $($tokens[$role])"}
  $args=@{Uri=$base+$path;Method=$verb;Headers=$headers;UseBasicParsing=$true;TimeoutSec=20}
  if($null -ne $body){$args.ContentType='application/json';$args.Body=ConvertTo-Json -InputObject $body -Depth 5 -Compress}
  try{$res=Invoke-WebRequest @args;return @{Code=[int]$res.StatusCode;Value=if($res.Content){ConvertFrom-Json $res.Content}else{$null}}}
  catch{$response=$_.Exception.Response;if($null -eq $response){throw};return @{Code=[int]$response.StatusCode;Value=$null}}
}
function Check($name,$result,[int]$expected) {
  if($result.Code -ne $expected){throw "$($name): expected HTTP $expected got $($result.Code)"}
  $script:count++; Write-Output "PASS $name"
}
function Login($role,$account){
  $result=Api POST '/api/auth/login' '' @{email=$account.Email;password=$account.Password}
  Check "$role login" $result 200
  $tokens[$role]=$result.Value.accessToken
}
Login Admin $seedAdmin
Login Doctor $seedDoctor
Check 'Unauthenticated leave denied' (Api GET '/api/scheduling/leave' '') 401
Check 'Doctor cannot read Admin leave review queue' (Api GET '/api/scheduling/leave/admin' Doctor) 403
Check 'Admin can access leave review queue' (Api GET '/api/scheduling/leave/admin' Admin) 200
Check 'Doctor can access their own leave history' (Api GET '/api/scheduling/leave' Doctor) 200
Check 'Admin can read notification inbox' (Api GET '/api/scheduling/notifications' Admin) 200
Check 'Doctor denied creating a shift' (Api POST "/api/scheduling/doctors/$([guid]::NewGuid())/shifts" Doctor @{doctorId=[guid]::NewGuid();dayOfWeek=2;startTime='08:00:00';endTime='12:00:00'}) 403
Check 'Doctor denied approving a leave request' (Api POST "/api/scheduling/leave/$([guid]::NewGuid())/review" Doctor @{decision='Approved';rowVersion='AQA='}) 403
$account=Api POST '/api/staff' Admin @{fullName="QA Phase2 Admin $tag";email=$email;password=$pass;role='Admin'}
Check 'Create second temporary active Admin' $account 201
$qaUserId=$account.Value.id
$qaLogin=@{Email=$email;Password=$pass}
Login OtherAdmin $qaLogin
$start=[datetime]::UtcNow.Date.AddDays(17).AddHours(9)
$end=$start.AddHours(5)
$leave=Api POST '/api/scheduling/leave' OtherAdmin @{startUtc=$start.ToString('yyyy-MM-ddTHH:mm:ssZ');endUtc=$end.ToString('yyyy-MM-ddTHH:mm:ssZ');leaveType='Vacation';reason="Fictional QA verification $tag"}
Check 'Other Admin submits own leave with reason' $leave 200
$leaveId=$leave.Value.id
Check 'Same Admin cannot approve their own leave' (Api POST "/api/scheduling/leave/$leaveId/review" OtherAdmin @{decision='Approved';rowVersion=$leave.Value.rowVersion}) 400
$alert=Api GET '/api/scheduling/notifications' Admin
Check 'Main Admin reads persisted leave notification' $alert 200
$matching=$alert.Value|Where-Object relatedEntityId -eq $leaveId|Select-Object -First 1
if(!$matching -or $matching.targetPath -ne "/leave?request=$leaveId"){throw 'Leave notification is not linked'}
$script:count++;Write-Output 'PASS Leave notification includes direct review link'
$review=Api POST "/api/scheduling/leave/$leaveId/review" Admin @{decision='Rejected';rowVersion=$leave.Value.rowVersion;reviewNote='QA decision test'}
Check 'Another active Admin rejects leave' $review 200
if($review.Value.status -ne 'Rejected'){throw 'Incorrect state after rejection'}
Check 'Double review prevented' (Api POST "/api/scheduling/leave/$leaveId/review" Admin @{decision='Approved';rowVersion=$review.Value.rowVersion}) 400
$inbox=Api GET '/api/scheduling/notifications' OtherAdmin
Check 'Requester notification inbox' $inbox 200
if(!($inbox.Value|Where-Object {$_.relatedEntityId -eq $leaveId -and $_.type -eq 'LeaveRejected'})){throw 'Employee decision notice missing'}
$script:count++;Write-Output 'PASS Employee gets decision notification'
$archive=Api DELETE "/api/archive-catalog/staff/$qaUserId" Admin
Check 'Deactivate temporary Admin test account' $archive 204
Write-Output "PHASE2_API_ASSERTIONS_PASSED=$count"
Write-Output "QA_TEMP_EMAIL=$email"
