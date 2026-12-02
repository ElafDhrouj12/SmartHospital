param([switch]$KeepTestData)
$ErrorActionPreference='Stop'
$base='http://localhost:5128'
$root=(Split-Path -Parent $PSScriptRoot)
$config=Get-Content (Join-Path $root 'src\SmartHospital.API\appsettings.Development.local.json') -Raw | ConvertFrom-Json
$tokens=@{}
$ids=@{Users=@();Profiles=@();Departments=@()}
$passes=0
function CallApi([string]$method,[string]$path,[string]$role,[object]$body=$null) {
  $headers=@{}
  if($tokens.ContainsKey($role)){$headers.Authorization='Bearer '+$tokens[$role]}
  $params=@{Uri="$base$path";Method=$method;Headers=$headers;UseBasicParsing=$true;TimeoutSec=15}
  if($null -ne $body){$params.ContentType='application/json';$params.Body=ConvertTo-Json -InputObject $body -Depth 7 -Compress}
  try {
    $r=Invoke-WebRequest @params
    $data=if($r.Content){ConvertFrom-Json -InputObject $r.Content}else{$null}
    return @{Status=[int]$r.StatusCode;Data=$data}
  }catch{
    $response=$_.Exception.Response
    if($null -eq $response){throw}
    return @{Status=[int]$response.StatusCode;Data=$null}
  }
}
function Check([string]$label,[object]$result,[int]$expected) {
  if($result.Status -ne $expected){throw "$label returned $($result.Status), expected $expected"}
  $script:passes++;Write-Output "PASS $label HTTP $expected"
}
function Login([string]$role) {
  $user=$config.DevStaffAccounts|Where-Object {$_.Role -eq $role}|Select-Object -First 1
  if(-not $user){throw "Missing development account for $role"}
  $login=CallApi 'POST' '/api/auth/login' '' @{email=$user.Email;password=$user.Password}
  Check "$role login" $login 200
  $tokens[$role]=$login.Data.accessToken
}
try {
  Login 'Admin'
  Login 'Doctor'
  Login 'Nurse'
  Check 'Anonymous staff denied' (CallApi 'GET' '/api/staff' '') 401
  Check 'Doctor staff list denied' (CallApi 'GET' '/api/staff' 'Doctor') 403
  Check 'Nurse staff create denied' (CallApi 'POST' '/api/staff' 'Nurse' @{fullName='QA Unauthorized';email='nobody@test.invalid';password='SafePass!123456';role='Doctor'}) 403
  Check 'Doctor department read allowed' (CallApi 'GET' '/api/departments' 'Doctor') 200
  Check 'Doctor department creation denied' (CallApi 'POST' '/api/departments' 'Doctor' @{name='QA Unauthorized Dept';description='testing'}) 403
  Check 'Nurse doctor creation denied' (CallApi 'POST' '/api/doctors' 'Nurse' @{userId=[guid]::NewGuid().ToString();specialty='Emergency'}) 403
  Check 'Admin list accounts' (CallApi 'GET' '/api/staff' 'Admin') 200
  $suffix=[guid]::NewGuid().ToString('N').Substring(0,11)
  $dept=CallApi 'POST' '/api/departments' 'Admin' @{name="QA Hospital Department $suffix";description='temporary integration test'}
  Check 'Admin creates department' $dept 200
  $deptId=$dept.Data.id;$ids.Departments+= $deptId
  $conflict=CallApi 'POST' '/api/departments' 'Admin' @{name="QA Hospital Department $suffix";description='same department'}
  Check 'Duplicate department denied' $conflict 409
  $stale=CallApi 'PUT' "/api/departments/$deptId" 'Admin' @{id=$deptId;name='stale';description='';isActive=$true;rowVersion='AAAAAAAAAAA='}
  Check 'Department stale rowversion conflict' $stale 409
  $doctorAccount=CallApi 'POST' '/api/staff' 'Admin' @{fullName="QA Doctor $suffix";email="qa-doctor-$suffix@smarthospital.local";password='QaSecure!12345Ab';role='Doctor'}
  Check 'Admin creates doctor account' $doctorAccount 201
  $doctorUserId=$doctorAccount.Data.id;$ids.Users+=$doctorUserId
  $nurseAccount=CallApi 'POST' '/api/staff' 'Admin' @{fullName="QA Nurse $suffix";email="qa-nurse-$suffix@smarthospital.local";password='QaSecure!12345Ab';role='Nurse'}
  Check 'Admin creates nurse account' $nurseAccount 201
  $nurseUserId=$nurseAccount.Data.id;$ids.Users+=$nurseUserId
  Check 'Staff duplicate email conflict' (CallApi 'POST' '/api/staff' 'Admin' @{fullName='Duplicate';email=$doctorAccount.Data.email;password='QaSecure!12345Ab';role='Doctor'}) 409
  $doctor=CallApi 'POST' '/api/doctors' 'Admin' @{userId=$doctorUserId;specialty='Emergency Medicine'}
  Check 'Admin links doctor profile' $doctor 200
  $doctorId=$doctor.Data.id;$ids.Profiles+=$doctorId
  Check 'Doctor profile duplicate blocked' (CallApi 'POST' '/api/doctors' 'Admin' @{userId=$doctorUserId;specialty='Emergency Medicine'}) 409
  $nurse=CallApi 'POST' '/api/nurses' 'Admin' @{userId=$nurseUserId;departmentId=$deptId}
  Check 'Admin links nurse profile and department' $nurse 200
  $nurseId=$nurse.Data.id;$ids.Profiles+=$nurseId
  $assigned=CallApi 'POST' "/api/doctors/$doctorId/departments/$deptId" 'Admin'
  Check 'Admin assigns doctor to department' $assigned 200
  if($assigned.Data.departments.Count -lt 1){throw 'Doctor department assignment missing'}
  Check 'Duplicate doctor department blocked' (CallApi 'POST' "/api/doctors/$doctorId/departments/$deptId" 'Admin') 409
  Check 'Doctor department assignment modification blocked' (CallApi 'DELETE' "/api/doctors/$doctorId/departments/$deptId" 'Doctor') 403
  Check 'Nurse profile modification blocked' (CallApi 'PUT' "/api/nurses/$nurseId" 'Nurse' @{id=$nurseId;departmentId=$deptId;isActive=$true;rowVersion=$nurse.Data.rowVersion}) 403
  Check 'Role change blocked for linked clinical profile' (CallApi 'PUT' "/api/staff/$doctorUserId/role" 'Admin' @{id=$doctorUserId;role='Receptionist'}) 400
  $removed=CallApi 'DELETE' "/api/doctors/$doctorId/departments/$deptId" 'Admin'
  Check 'Admin removes doctor department assignment' $removed 200
  $updated=CallApi 'PUT' "/api/departments/$deptId" 'Admin' @{id=$deptId;name=$dept.Data.name;description='changed';isActive=$false;rowVersion=$dept.Data.rowVersion}
  Check 'Admin disables department' $updated 200
  Check 'Cannot assign inactive department' (CallApi 'POST' "/api/doctors/$doctorId/departments/$deptId" 'Admin') 400
  $myAdmin=($config.DevStaffAccounts|Where-Object {$_.Role -eq 'Admin'}|Select-Object -First 1)
  $list=CallApi 'GET' '/api/staff' 'Admin'
  $self=$list.Data | Where-Object {$_.email -eq $myAdmin.Email}|Select-Object -First 1
  Check 'Cannot deactivate own admin account' (CallApi 'PUT' "/api/staff/$($self.id)" 'Admin' @{id=$self.id;fullName=$self.fullName;isActive=$false}) 400
  Write-Output "TOTAL_PHASE1_API_ASSERTIONS=$passes"
}finally{
  if(-not $KeepTestData) {
    $userIds=@($ids.Users | Where-Object {$_ -match '^[0-9a-f-]{36}$'})
    $deptIds=@($ids.Departments | Where-Object {$_ -match '^[0-9a-f-]{36}$'})
    if($userIds.Count -gt 0 -or $deptIds.Count -gt 0){
      $allUsers=($userIds |ForEach-Object {"'$_'"}) -join ','
      $allDepts=($deptIds|ForEach-Object {"'$_'"}) -join ','
      $sql=@()
      if($allUsers){$sql+="DELETE FROM dbo.DoctorDepartments WHERE DoctorId IN (SELECT Id FROM dbo.Doctors WHERE UserId IN ($allUsers));"
        $sql+="DELETE FROM dbo.Doctors WHERE UserId IN ($allUsers);"
        $sql+="DELETE FROM dbo.Nurses WHERE UserId IN ($allUsers);"
        $sql+="DELETE FROM dbo.AspNetUserRoles WHERE UserId IN ($allUsers);"
        $sql+="DELETE FROM dbo.AspNetUsers WHERE Id IN ($allUsers);"}
      if($allDepts){$sql+="DELETE FROM dbo.DoctorDepartments WHERE DepartmentId IN ($allDepts);"
        $sql+="DELETE FROM dbo.Nurses WHERE DepartmentId IN ($allDepts);"
        $sql+="DELETE FROM dbo.Departments WHERE Id IN ($allDepts);"}
      $query='SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET ANSI_WARNINGS ON; SET ANSI_PADDING ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF; SET XACT_ABORT ON;BEGIN TRAN;'+($sql -join '')+'COMMIT TRAN;'
      & sqlcmd -S '.\SSQL' -d SmartHospitalDevelopmentDb -E -b -Q $query | Out-Null
      if($LASTEXITCODE -ne 0){throw 'QA CLEANUP FAILED'}else{Write-Output 'QA TEST ENTITIES CLEANED'}
    }
  }
}
