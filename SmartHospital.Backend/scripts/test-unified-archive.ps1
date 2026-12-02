$ErrorActionPreference='Stop'
$root=(Split-Path -Parent $PSScriptRoot)
$cfg=Get-Content (Join-Path $root 'src\SmartHospital.API\appsettings.Development.local.json') -Raw | ConvertFrom-Json
$tokens=@{}
$prefix='QA Unified Archive '+[guid]::NewGuid().ToString('N').Substring(0,10)
$passes=0
function Call($method,$path,$role,$body=$null){
  $args=@{Uri='http://localhost:5128'+$path;Method=$method;Headers=@{};TimeoutSec=15;UseBasicParsing=$true}
  if($role -and $tokens.ContainsKey($role)){$args.Headers.Authorization='Bearer '+$tokens[$role]}
  if($null -ne $body){$args.Body=ConvertTo-Json -InputObject $body -Depth 5 -Compress;$args.ContentType='application/json'}
  try{$res=Invoke-WebRequest @args;return @{Status=[int]$res.StatusCode;Data=if($res.Content){ConvertFrom-Json -InputObject $res.Content}else{$null}}}
  catch{$response=$_.Exception.Response;if($null -eq $response){throw};return @{Status=[int]$response.StatusCode;Data=$null}}
}
function Assert($label,$result,[int]$status){
 if($result.Status -ne $status){throw "$label expected HTTP $status, received HTTP $($result.Status)"}
 $script:passes++;Write-Output "PASS $label ($status)"
}
foreach($role in @('Admin','Doctor')){
 $acc=$cfg.DevStaffAccounts|Where-Object Role -eq $role|Select-Object -First 1
 $auth=Call 'POST' '/api/auth/login' '' @{email=$acc.Email;password=$acc.Password}
 Assert "$role login" $auth 200
 $tokens[$role]=$auth.Data.accessToken
}
try {
 Assert 'Anonymous archive list rejected' (Call 'GET' '/api/archive-catalog/rooms' '') 401
 Assert 'Doctor archive list rejected' (Call 'GET' '/api/archive-catalog/rooms' 'Doctor') 403
 Assert 'Doctor archival change rejected' (Call 'DELETE' "/api/archive-catalog/beds/$([guid]::NewGuid())" 'Doctor') 403
 foreach($cat in @('staff','doctors','nurses','departments','rooms','beds')){
   Assert "Admin can list $cat" (Call 'GET' "/api/archive-catalog/$cat" 'Admin') 200
 }
 $accounts=(Call 'GET' '/api/staff' 'Admin').Data
 $adminEmail=($cfg.DevStaffAccounts|Where-Object Role -eq 'Admin'|Select-Object -First 1).Email
 $current=$accounts|Where-Object email -eq $adminEmail|Select-Object -First 1
 Assert 'Cannot archive current Admin account' (Call 'DELETE' "/api/archive-catalog/staff/$($current.id)" 'Admin') 400

 $dept=Call 'POST' '/api/departments' 'Admin' @{name=$prefix;description='Fictional, auto-cleaned archive verification'}
 Assert 'Create temporary department' $dept 200
 $deptId=$dept.Data.id
 $room=Call 'POST' '/api/rooms' 'Admin' @{departmentId=$deptId;name='QA Suite';capacity=1;isSuite=$true}
 Assert 'Create suite with department' $room 200
 if(-not $room.Data.isSuite){throw 'Suite flag was not persisted'}
 $roomId=$room.Data.id
 $bed=Call 'POST' '/api/beds' 'Admin' @{roomId=$roomId;label='QA-BED-01';status='Available'}
 Assert 'Create temporary bed' $bed 200
 $bedId=$bed.Data.id

 Assert 'Cannot archive occupied room containing bed' (Call 'DELETE' "/api/archive-catalog/rooms/${roomId}?rowVersion=$([uri]::EscapeDataString($room.Data.rowVersion))" 'Admin') 409
 Assert 'Archive available bed' (Call 'DELETE' "/api/archive-catalog/beds/${bedId}?rowVersion=$([uri]::EscapeDataString($bed.Data.rowVersion))" 'Admin') 204
 $savedBed=(Call 'GET' '/api/archive-catalog/beds' 'Admin').Data|Where-Object id -eq $bedId|Select-Object -First 1
 if($null -eq $savedBed){throw 'Bed missing from archive listing'}
 $script:passes++; Write-Output 'PASS Archived bed appears in Bed tab'
 $roomNew=(Call 'GET' '/api/rooms' 'Admin').Data|Where-Object id -eq $roomId|Select-Object -First 1
 Assert 'Archive empty room' (Call 'DELETE' "/api/archive-catalog/rooms/${roomId}?rowVersion=$([uri]::EscapeDataString($roomNew.rowVersion))" 'Admin') 204
 $savedRoom=(Call 'GET' '/api/archive-catalog/rooms' 'Admin').Data|Where-Object id -eq $roomId|Select-Object -First 1
 if($null -eq $savedRoom){throw 'Room missing from archive listing'}
 $script:passes++;Write-Output 'PASS Archived room appears in Room tab'
 Assert 'Archive empty department' (Call 'DELETE' "/api/archive-catalog/departments/${deptId}?rowVersion=$([uri]::EscapeDataString($dept.Data.rowVersion))" 'Admin') 204
 $savedDept=(Call 'GET' '/api/archive-catalog/departments' 'Admin').Data|Where-Object id -eq $deptId|Select-Object -First 1
 if($null -eq $savedDept){throw 'Department missing from archive listing'}
 $script:passes++;Write-Output 'PASS Archived department appears in Department tab'

 Assert 'Bed cannot restore before parent room' (Call 'POST' "/api/archive-catalog/beds/$bedId/restore" 'Admin' @{rowVersion=$savedBed.rowVersion}) 400
 Assert 'Room cannot restore before parent department' (Call 'POST' "/api/archive-catalog/rooms/$roomId/restore" 'Admin' @{rowVersion=$savedRoom.rowVersion}) 400
 Assert 'Restore department' (Call 'POST' "/api/archive-catalog/departments/$deptId/restore" 'Admin' @{rowVersion=$savedDept.rowVersion}) 204
 Assert 'Restore room' (Call 'POST' "/api/archive-catalog/rooms/$roomId/restore" 'Admin' @{rowVersion=$savedRoom.rowVersion}) 204
 Assert 'Restore bed' (Call 'POST' "/api/archive-catalog/beds/$bedId/restore" 'Admin' @{rowVersion=$savedBed.rowVersion}) 204

 $newRoom=(Call 'GET' '/api/rooms' 'Admin').Data|Where-Object id -eq $roomId|Select-Object -First 1
 if(-not $newRoom.isSuite -or $newRoom.departmentId -ne $deptId -or $newRoom.capacity -ne 1){
    throw 'Suite or department metadata did not survive archive/restore'
 }
 $script:passes++;Write-Output 'PASS Suite, department and capacity preserved'
 Write-Output "ARCHIVE_ASSERTIONS_PASSED=$passes"
}finally {
 $escaped=$prefix.Replace("'","''")
 $sql=@"
SET QUOTED_IDENTIFIER ON;SET ANSI_NULLS ON;SET ANSI_WARNINGS ON;SET ANSI_PADDING ON;
SET ARITHABORT ON;SET CONCAT_NULL_YIELDS_NULL ON;SET NUMERIC_ROUNDABORT OFF;
SET XACT_ABORT ON;BEGIN TRAN;
DELETE FROM dbo.Beds WHERE RoomId IN (SELECT r.Id FROM dbo.Rooms r JOIN dbo.Departments d ON d.Id=r.DepartmentId WHERE d.Name=N'$escaped');
DELETE FROM dbo.Rooms WHERE DepartmentId IN (SELECT Id FROM dbo.Departments WHERE Name=N'$escaped');
DELETE FROM dbo.Departments WHERE Name=N'$escaped';
COMMIT TRAN;
"@
 sqlcmd -S '.\SSQL' -d SmartHospitalDevelopmentDb -E -b -Q $sql | Out-Null
 if($LASTEXITCODE -ne 0){throw 'QA archive cleanup failed'}
 Write-Output 'QA ARCHIVE RECORDS CLEANED'
}
