$ErrorActionPreference='Stop'
$base='http://localhost:5128'
$path=(Join-Path (Split-Path -Parent $PSScriptRoot) 'src\SmartHospital.API\appsettings.Development.local.json')
$config=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
$tokens=@{}
$count=0
$testId=$null
function Http([string]$method,[string]$url,[string]$role,[object]$body=$null){
  $headers=@{}
  if($role -and $script:tokens.ContainsKey($role)){$headers.Authorization='Bearer '+$script:tokens[$role]}
  $args=@{Uri=$base+$url;Method=$method;Headers=$headers;UseBasicParsing=$true;TimeoutSec=15}
  if($null -ne $body){$args.ContentType='application/json';$args.Body=($body|ConvertTo-Json -Depth 6 -Compress)}
  try{
    $r=Invoke-WebRequest @args
    $data=$null
    if($r.Content){$data=$r.Content|ConvertFrom-Json}
    return @{ Status=[int]$r.StatusCode; Data=$data }
  }catch{
    if(-not $_.Exception.Response){throw}
    $data=$null
    if($_.ErrorDetails.Message){try{$data=$_.ErrorDetails.Message|ConvertFrom-Json}catch{}}
    return @{Status=[int]$_.Exception.Response.StatusCode;Data=$data}
  }
}
function Must([string]$name,[object]$result,[int]$code){
  if($result.Status -ne $code){throw "$name got HTTP $($result.Status), expected $code"}
  $script:count++;Write-Output "PASS $name ($code)"
}
foreach($role in @('Doctor','Nurse','Admin','Receptionist')){
  $user=$config.DevStaffAccounts|Where-Object Role -EQ $role | Select-Object -First 1
  $response=Http 'POST' '/api/auth/login' '' @{email=$user.Email;password=$user.Password}
  if($response.Status -eq 429){Start-Sleep -Seconds 62;$response=Http 'POST' '/api/auth/login' '' @{email=$user.Email;password=$user.Password}}
  if($response.Status -ne 200 -or -not $response.Data.accessToken){throw "Login failed for $role HTTP $($response.Status)"}
  $tokens[$role]=$response.Data.accessToken
}
try {
  Must 'anonymous archive blocked' (Http 'GET' '/api/archive/patients' '') 401
  foreach($role in @('Doctor','Nurse','Receptionist')){
    Must "$role archive list blocked" (Http 'GET' '/api/archive/patients' $role) 403
  }
  Must 'admin archive list allowed' (Http 'GET' '/api/archive/patients' 'Admin') 200
  $unique=[Guid]::NewGuid().ToString('N').Substring(0,10)
  $sample=@{fullName="QA Archive $unique";dateOfBirth='1998-06-13';gender='Female';phone="555-$unique";address='Fictional archive QA';emergencyContactName='QA Contact';emergencyContactPhone='555-0110'}
  $created=Http 'POST' '/api/patients' 'Doctor' $sample
  Must 'doctor creates isolated test patient' $created 201
  $testId=[string]$created.Data.id
  $version=[string]$created.Data.rowVersion
  Must 'admin archives test patient' (Http 'POST' "/api/patients/$testId/archive" 'Admin' @{rowVersion=$version}) 204
  $archived=Http 'GET' "/api/archive/patients/$testId" 'Admin'
  Must 'admin reads archived patient' $archived 200
  if(-not $archived.Data.isArchived){throw 'Archive flag missing'}
  $version=[string]$archived.Data.rowVersion
  $edit=@{id=$testId;fullName="QA Archive Corrected $unique";dateOfBirth='1998-06-13';gender='Female';phone="555-$unique";address='Fictional corrected address';emergencyContactName='QA Contact';emergencyContactPhone='555-0110';rowVersion=$version}
  foreach($role in @('Doctor','Nurse','Receptionist')){
    Must "$role cannot edit archived patient" (Http 'PUT' "/api/archive/patients/$testId" $role $edit) 403
    Must "$role cannot restore archived patient" (Http 'POST' "/api/archive/patients/$testId/restore" $role @{rowVersion=$version}) 403
  }
  $edited=Http 'PUT' "/api/archive/patients/$testId" 'Admin' $edit
  Must 'admin edits archived patient' $edited 200
  if(-not $edited.Data.isArchived -or $edited.Data.fullName -ne $edit.fullName){throw 'Archived edit did not persist'}
  Must 'stale update conflict' (Http 'PUT' "/api/archive/patients/$testId" 'Admin' $edit) 409
  $version=[string]$edited.Data.rowVersion
  $restored=Http 'POST' "/api/archive/patients/$testId/restore" 'Admin' @{rowVersion=$version}
  Must 'admin restores archived patient' $restored 200
  if($restored.Data.isArchived){throw 'Restored patient remains archived'}
  Must 'receptionist sees restored patient' (Http 'GET' "/api/patients/$testId" 'Receptionist') 200
  Must 'restored patient not in archive detail' (Http 'GET' "/api/archive/patients/$testId" 'Admin') 404
  $audit = & sqlcmd -S '.\SSQL' -d 'SmartHospitalDevelopmentDb' -E -W -h -1 -Q "SET NOCOUNT ON; SELECT Action FROM dbo.PatientArchiveEvents WHERE PatientId = '$testId' ORDER BY OccurredAt;"
  $actions=@($audit | Where-Object {$_ -match '^(Archived|ArchiveEdited|Restored)$'})
  if($actions.Count -ne 3 -or -not ($actions -contains 'Archived') -or -not ($actions -contains 'ArchiveEdited') -or -not ($actions -contains 'Restored')){
    throw "Unexpected audit actions: $($actions -join ',')"
  }
  Write-Output 'PASS archive audit retained Archive/Edit/Restore history'
  Write-Output "TOTAL_HTTP_ASSERTIONS=$count"
}finally{
  if($testId -and $testId -match '^[0-9a-fA-F-]{36}$'){
    & sqlcmd -S '.\SSQL' -d 'SmartHospitalDevelopmentDb' -E -b -Q "DELETE FROM dbo.PatientArchiveEvents WHERE PatientId='$testId'; DELETE FROM dbo.Patients WHERE Id='$testId';" | Out-Null
    if($LASTEXITCODE -ne 0){throw 'QA cleanup failed'}
    Write-Output 'CLEANED_UP_ONLY_QA_PATIENT'
  }
}
