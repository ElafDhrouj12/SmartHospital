$ErrorActionPreference='Stop'
$cfg=Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) 'src\SmartHospital.API\appsettings.Development.local.json') -Raw|ConvertFrom-Json
$admin=$cfg.DevStaffAccounts|Where-Object Role -eq 'Admin'|Select-Object -First 1
$suffix=[guid]::NewGuid().ToString('N').Substring(0,10)
$email="qa-archive-doctor-$suffix@smarthospital.local"
$done=0
function Api($method,$path,$body=$null){
 $args=@{Uri="http://localhost:5128$path";Method=$method;Headers=@{Authorization='Bearer '+$script:token};UseBasicParsing=$true;TimeoutSec=15}
 if($null -ne $body){$args.ContentType='application/json';$args.Body=ConvertTo-Json -InputObject $body -Depth 5 -Compress}
 try{$r=Invoke-WebRequest @args;return @{Code=[int]$r.StatusCode;Body=if($r.Content){ConvertFrom-Json $r.Content}else{$null}}}
 catch{$res=$_.Exception.Response;if(!$res){throw};return @{Code=[int]$res.StatusCode;Body=$null}}
}
function Check($message,$actual,$expected){
 if($actual.Code -ne $expected){throw "${message}: HTTP $($actual.Code) instead of $expected"}
 $script:done++;Write-Output "PASS $message"
}
try {
 $login=Invoke-RestMethod -Method POST -Uri 'http://localhost:5128/api/auth/login' -ContentType 'application/json' -Body (ConvertTo-Json @{email=$admin.Email;password=$admin.Password}) -TimeoutSec 15
 $script:token=$login.accessToken
 $account=Api 'POST' '/api/staff' @{fullName="QA Archived Doctor $suffix";email=$email;password='SecureDemo!125Abc';role='Doctor'}
 Check 'Admin creates temporary staff account' $account 201
 $userId=$account.Body.id
 $doc=Api 'POST' '/api/doctors' @{userId=$userId;specialty='Fictional QA Medicine'}
 Check 'Admin links temporary doctor profile' $doc 200
 $doctorId=$doc.Body.id
 Check 'Admin archives doctor profile' (Api 'DELETE' "/api/archive-catalog/doctors/${doctorId}?rowVersion=$([uri]::EscapeDataString($doc.Body.rowVersion))") 204
 $archived=Api 'GET' '/api/archive-catalog/doctors'
 Check 'Archived doctor list' $archived 200
 $found=$archived.Body|Where-Object id -eq $doctorId|Select-Object -First 1
 if(!$found){throw 'Doctor profile not found in Archive View'}
 $script:done++;Write-Output 'PASS Doctor in archive tab'
 Check 'Admin restores doctor profile' (Api 'POST' "/api/archive-catalog/doctors/$doctorId/restore" @{rowVersion=$found.rowVersion}) 204

 Check 'Admin archives staff account' (Api 'DELETE' "/api/archive-catalog/staff/$userId") 204
 $archivedUsers=Api 'GET' '/api/archive-catalog/staff'
 Check 'Archived staff list' $archivedUsers 200
 $foundUser=$archivedUsers.Body|Where-Object id -eq $userId|Select-Object -First 1
 if(!$foundUser){throw 'Staff account not found in Archive View'}
 $script:done++;Write-Output 'PASS Staff in archive tab'
 if($foundUser.PSObject.Properties.Name -contains 'password' -or $foundUser.PSObject.Properties.Name -contains 'passwordHash'){
    throw 'Password must not be returned by Archive View'
 }
 $script:done++;Write-Output 'PASS Password fields never exposed'
 Check 'Admin restores staff account' (Api 'POST' "/api/archive-catalog/staff/$userId/restore" @{rowVersion=$null}) 204
 $staff=(Api 'GET' '/api/staff').Body|Where-Object id -eq $userId
 if(!$staff.isActive){throw 'Restored staff account is not active'}
 $script:done++;Write-Output 'PASS Restored account active'
 Write-Output "STAFF_PROFILE_ARCHIVE_ASSERTIONS=$done"
}finally{
 $q=@"
SET QUOTED_IDENTIFIER ON;SET ANSI_NULLS ON;SET ANSI_WARNINGS ON;SET ANSI_PADDING ON;
SET ARITHABORT ON;SET CONCAT_NULL_YIELDS_NULL ON;SET NUMERIC_ROUNDABORT OFF;SET XACT_ABORT ON;BEGIN TRAN;
DELETE FROM dbo.DoctorActivities WHERE DoctorId IN (SELECT d.Id FROM dbo.Doctors d JOIN dbo.AspNetUsers u ON d.UserId=u.Id WHERE u.Email=N'$email');
DELETE FROM dbo.DoctorDepartments WHERE DoctorId IN (SELECT d.Id FROM dbo.Doctors d JOIN dbo.AspNetUsers u ON d.UserId=u.Id WHERE u.Email=N'$email');
DELETE FROM dbo.Doctors WHERE UserId IN (SELECT Id FROM dbo.AspNetUsers WHERE Email=N'$email');
DELETE FROM dbo.AspNetUserRoles WHERE UserId IN (SELECT Id FROM dbo.AspNetUsers WHERE Email=N'$email');
DELETE FROM dbo.AspNetUsers WHERE Email=N'$email';
COMMIT TRAN;
"@
 sqlcmd -S '.\SSQL' -d SmartHospitalDevelopmentDb -E -b -Q $q | Out-Null
 if($LASTEXITCODE -ne 0){throw 'QA staff cleanup failed'}
 Write-Output 'QA STAFF AND DOCTOR PROFILE CLEANED'
}
