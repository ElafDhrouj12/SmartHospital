$ErrorActionPreference='Stop'
$root=(Split-Path -Parent $PSScriptRoot)
$cfg=Get-Content (Join-Path $root 'src\SmartHospital.API\appsettings.Development.local.json') -Raw|ConvertFrom-Json
$tokens=@{}
$prefix='QA Facility '+[guid]::NewGuid().ToString('N').Substring(0,10)
$passes=0
function Req($method,$url,$role,$obj=$null){
 $p=@{Uri='http://localhost:5128'+$url;Method=$method;UseBasicParsing=$true;TimeoutSec=15;Headers=@{}}
 if($role -and $tokens.ContainsKey($role)){$p.Headers.Authorization='Bearer '+$tokens[$role]}
 if($null -ne $obj){$p.Body=ConvertTo-Json -InputObject $obj -Depth 5 -Compress;$p.ContentType='application/json'}
 try{$r=Invoke-WebRequest @p;return @{Status=[int]$r.StatusCode;Data=if($r.Content){ConvertFrom-Json $r.Content}else{$null}}}
 catch{$res=$_.Exception.Response;if(!$res){throw};return @{Status=[int]$res.StatusCode;Data=$null}}
}
function OK($label,$res,[int]$status){
 if($res.Status -ne $status){throw "$label expected $status got $($res.Status)"}
 $script:passes++;Write-Output "PASS $label HTTP $status"
}
foreach($role in @('Admin','Doctor')){
 $acc=$cfg.DevStaffAccounts|Where-Object Role -eq $role|Select-Object -First 1
 $r=Req 'POST' '/api/auth/login' '' @{email=$acc.Email;password=$acc.Password}
 OK "$role login" $r 200
 $tokens[$role]=$r.Data.accessToken
}
try{
 OK 'Unauthenticated rooms denied' (Req 'GET' '/api/rooms' '') 401
 OK 'Doctor room list denied' (Req 'GET' '/api/rooms' 'Doctor') 403
 OK 'Doctor bed list denied' (Req 'GET' '/api/beds' 'Doctor') 403
 OK 'Doctor room create denied' (Req 'POST' '/api/rooms' 'Doctor' @{departmentId=[guid]::NewGuid();name='NO';capacity=2}) 403
 OK 'Admin rooms list' (Req 'GET' '/api/rooms' 'Admin') 200
 OK 'Admin beds list' (Req 'GET' '/api/beds' 'Admin') 200
 $dept=Req 'POST' '/api/departments' 'Admin' @{name=$prefix;description='Temporary QA inventory'}
 OK 'Admin creates QA department' $dept 200
 $departmentId=$dept.Data.id
 $room=Req 'POST' '/api/rooms' 'Admin' @{departmentId=$departmentId;name='QA-R01';capacity=1}
 OK 'Admin creates room' $room 200
 $roomId=$room.Data.id
 OK 'Duplicate room blocked' (Req 'POST' '/api/rooms' 'Admin' @{departmentId=$departmentId;name='QA-R01';capacity=1}) 409
 OK 'Cannot remove department with room' (Req 'DELETE' "/api/departments/${departmentId}?rowVersion=$([uri]::EscapeDataString($dept.Data.rowVersion))" 'Admin') 400
 $bed=Req 'POST' '/api/beds' 'Admin' @{roomId=$roomId;label='QA-B01';status='Available'}
 OK 'Admin creates bed' $bed 200
 $bedId=$bed.Data.id
 OK 'Over-capacity bed blocked' (Req 'POST' '/api/beds' 'Admin' @{roomId=$roomId;label='QA-B02';status='Available'}) 400
 $roomLatest=(Req 'GET' '/api/rooms' 'Admin').Data | Where-Object { $_.id -eq $roomId } | Select-Object -First 1
 OK 'Cannot remove non-empty room' (Req 'DELETE' "/api/rooms/${roomId}?rowVersion=$([uri]::EscapeDataString($roomLatest.rowVersion))" 'Admin') 400
 OK 'Manual occupied status forbidden' (Req 'PUT' "/api/beds/$bedId" 'Admin' @{id=$bedId;label='QA-B01';status='Occupied';rowVersion=$bed.Data.rowVersion}) 400
 $bedEdited=Req 'PUT' "/api/beds/$bedId" 'Admin' @{id=$bedId;label='QA-B01';status='Maintenance';rowVersion=$bed.Data.rowVersion}
 OK 'Admin changes bed to Maintenance' $bedEdited 200
 OK 'Stale version blocked' (Req 'PUT' "/api/beds/$bedId" 'Admin' @{id=$bedId;label='QA-B01';status='Available';rowVersion=$bed.Data.rowVersion}) 409
 OK 'Doctor bed delete denied' (Req 'DELETE' "/api/beds/${bedId}?rowVersion=$([uri]::EscapeDataString($bedEdited.Data.rowVersion))" 'Doctor') 403
 OK 'Admin deletes bed' (Req 'DELETE' "/api/beds/${bedId}?rowVersion=$([uri]::EscapeDataString($bedEdited.Data.rowVersion))" 'Admin') 204
 $roomLatest=(Req 'GET' '/api/rooms' 'Admin').Data | Where-Object { $_.id -eq $roomId } | Select-Object -First 1
 OK 'Admin deletes empty room' (Req 'DELETE' "/api/rooms/${roomId}?rowVersion=$([uri]::EscapeDataString($roomLatest.rowVersion))" 'Admin') 204
 OK 'Admin deletes empty department' (Req 'DELETE' "/api/departments/${departmentId}?rowVersion=$([uri]::EscapeDataString($dept.Data.rowVersion))" 'Admin') 204
 Write-Output "FACILITIES_TESTS_PASSED=$passes"
}finally{
 $quoted=$prefix.Replace("'","''")
 $sql=@"
SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET ANSI_WARNINGS ON;
SET ANSI_PADDING ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;
SET XACT_ABORT ON; BEGIN TRAN;
DELETE FROM dbo.Beds WHERE RoomId IN (SELECT r.Id FROM dbo.Rooms r JOIN dbo.Departments d ON r.DepartmentId=d.Id WHERE d.Name=N'$quoted');
DELETE FROM dbo.Rooms WHERE DepartmentId IN (SELECT Id FROM dbo.Departments WHERE Name=N'$quoted');
DELETE FROM dbo.Departments WHERE Name=N'$quoted';
COMMIT TRAN;
"@
 sqlcmd -S '.\SSQL' -d SmartHospitalDevelopmentDb -E -b -Q $sql | Out-Null
 if($LASTEXITCODE -ne 0){throw 'QA facility cleanup failed'}
 Write-Output 'FACILITY_QA_DATA_CLEANED'
}
