$ErrorActionPreference = 'Stop'
$base='http://localhost:5128'
$conf=Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) 'src\SmartHospital.API\appsettings.Development.local.json') -Raw | ConvertFrom-Json
$tokens=@{}
$created=New-Object System.Collections.Generic.List[string]
$counter=0

function CallApi([string]$method, [string]$route, [string]$role, [object]$payload=$null) {
    $headers=@{}
    if ($role -and $tokens.ContainsKey($role)) { $headers.Authorization='Bearer '+$tokens[$role] }
    $params=@{Uri=$base+$route;Method=$method;Headers=$headers;UseBasicParsing=$true;TimeoutSec=12}
    if($null -ne $payload){
        $params.ContentType='application/json'
        $params.Body=($payload|ConvertTo-Json -Depth 8 -Compress)
    }
    try{
        $r=Invoke-WebRequest @params
        $body=$null
        if($r.Content){try{$body=$r.Content|ConvertFrom-Json}catch{}}
        return @{ Status=[int]$r.StatusCode; Data=$body }
    }catch{
        if (-not $_.Exception.Response){throw}
        $code=[int]$_.Exception.Response.StatusCode
        $body=$null
        $raw=$_.ErrorDetails.Message
        if([string]::IsNullOrWhiteSpace($raw)){
            $stream=$_.Exception.Response.GetResponseStream()
            if($stream){
                $reader=[System.IO.StreamReader]::new($stream)
                $raw=$reader.ReadToEnd()
                $reader.Dispose()
            }
        }
        if($raw){ try{$body=$raw|ConvertFrom-Json}catch{} }
        return @{ Status=$code; Data=$body }
    }
}
function Check([string]$name,[object]$response,[int]$code) {
    if([int]$response.Status -ne $code){throw "$name expected HTTP $code, got $($response.Status)"}
    $script:counter++
    Write-Output ("PASS " + $name + " HTTP " + $code)
}
function Track($response){
    if(-not $response.Data.id){throw "Created patient did not return an ID"}
    $script:created.Add([string]$response.Data.id)
}
foreach($role in @('Doctor','Nurse','Receptionist','Admin')){
    $user=@($conf.DevStaffAccounts | Where-Object Role -EQ $role)[0]
    $login=CallApi 'POST' '/api/auth/login' '' @{email=$user.Email;password=$user.Password}
    if($login.Status -eq 429){Write-Output 'Rate limit reached for test client; retrying after its window.'; Start-Sleep -Seconds 62; $login=CallApi 'POST' '/api/auth/login' '' @{email=$user.Email;password=$user.Password}}
    if($login.Status -ne 200 -or -not $login.Data.accessToken){throw "Login failed for $role"}
    $tokens[$role]=$login.Data.accessToken
}
Write-Output 'PASS centralized staff login for 4 roles'
$unique=[Guid]::NewGuid().ToString('N').Substring(0,10)
$original=@{fullName="QA Patient $unique";dateOfBirth='2001-02-03';gender='Unspecified';phone="555-$unique";address='Fictional address';emergencyContactName='Demo Contact';emergencyContactPhone='555-0000'}
try {
    Check 'anonymous listing denied' (CallApi 'GET' '/api/patients' '') 401
    foreach($role in @('Doctor','Nurse','Receptionist','Admin')){
        Check "$role can list patients" (CallApi 'GET' '/api/patients' $role) 200
    }
    foreach($role in @('Receptionist','Admin')){
        Check "$role cannot create" (CallApi 'POST' '/api/patients' $role $original) 403
    }
    $doctorCreated=CallApi 'POST' '/api/patients' 'Doctor' $original
    Check 'doctor registers patient' $doctorCreated 201
    Track $doctorCreated
    if([string]::IsNullOrEmpty($doctorCreated.Data.rowVersion)){throw 'RowVersion missing'}
    $id=$doctorCreated.Data.id
    foreach($role in @('Receptionist','Admin')){
        Check "$role can view patient" (CallApi 'GET' "/api/patients/$id" $role) 200
    }
    $new=@{id=$id;fullName="QA Corrected $unique";dateOfBirth='2001-02-03';gender='Unspecified';phone="555-$unique";address='Corrected demo address';emergencyContactName='Demo Contact';emergencyContactPhone='555-0000';rowVersion=$doctorCreated.Data.rowVersion;completeTemporary=$false}
    Check "Receptionist cannot edit" (CallApi 'PUT' "/api/patients/$id" 'Receptionist' $new) 403
    $adminUpdated=CallApi 'PUT' "/api/patients/$id" 'Admin' $new
    Check 'admin corrects active patient' $adminUpdated 200
    $new.rowVersion=$adminUpdated.Data.rowVersion
    $updated=CallApi 'PUT' "/api/patients/$id" 'Doctor' $new
    Check 'doctor corrects patient' $updated 200
    if($updated.Data.fullName -ne $new.fullName){throw 'Patient update not persisted'}
    $stale=CallApi 'PUT' "/api/patients/$id" 'Nurse' $new
    Check 'stale row version rejected' $stale 409
    $new.rowVersion=$updated.Data.rowVersion
    $new.address='Nurse corrected demo address'
    $nurseUpdate=CallApi 'PUT' "/api/patients/$id" 'Nurse' $new
    Check 'nurse corrects patient' $nurseUpdate 200

    $same=@{fullName="QA Second $unique";dateOfBirth='2002-02-03';phone="555-$unique";gender='Unspecified';address='Fictional';emergencyContactName=$null;emergencyContactPhone=$null}
    $duplicate=CallApi 'POST' '/api/patients' 'Nurse' $same
    Check 'duplicate requires review' $duplicate 409
    if ($duplicate.Data.code -ne 'PossibleDuplicate' -or
        -not (@($duplicate.Data.matches) | Where-Object id -EQ $id)) {
        throw 'Duplicate response missing match'
    }
    $same.confirmPossibleDuplicate=$true
    $overridden=CallApi 'POST' '/api/patients' 'Nurse' $same
    Check 'explicit duplicate override' $overridden 201
    Track $overridden

    Check 'doctor cannot register unidentified' (CallApi 'POST' '/api/patients/temporary' 'Doctor') 403
    $temporary=CallApi 'POST' '/api/patients/temporary' 'Nurse'
    Check 'nurse registers unidentified emergency patient' $temporary 201
    Track $temporary
    if(-not $temporary.Data.isTemporary){throw 'Temporary flag missing'}
    $tempId=$temporary.Data.id
    $complete=@{id=$tempId;fullName="QA Identified $unique";dateOfBirth='2004-05-06';gender='Other';phone="555-temp-$unique";address='Fictional';emergencyContactName=$null;emergencyContactPhone=$null;rowVersion=$temporary.Data.rowVersion;completeTemporary=$true}
    $completed=CallApi 'PUT' "/api/patients/$tempId" 'Nurse' $complete
    Check 'nurse completes emergency identity' $completed 200
    if($completed.Data.isTemporary){throw 'Temporary flag not cleared'}

    foreach($role in @('Receptionist','Doctor','Nurse')){
        Check "$role cannot archive patient" (CallApi 'POST' "/api/patients/$tempId/archive" $role @{rowVersion=$completed.Data.rowVersion}) 403
    }
    $archived=CallApi 'POST' "/api/patients/$tempId/archive" 'Admin' @{rowVersion=$completed.Data.rowVersion}
    Check 'only admin archives patient' $archived 204
    Check 'doctor cannot browse archived profiles' (CallApi 'GET' '/api/patients?archived=true' 'Doctor') 403
    Check 'nurse cannot browse archived profiles' (CallApi 'GET' '/api/patients?archived=true' 'Nurse') 403
    Check 'archived patient omitted from active details' (CallApi 'GET' "/api/patients/$tempId" 'Doctor') 404
    Check 'receptionist cannot see archives' (CallApi 'GET' '/api/patients?archived=true' 'Receptionist') 403
    $archivedDetail=CallApi 'GET' ("/api/patients/$tempId" + "?includeArchived=true") 'Admin'
    Check 'admin retrieves archived history' $archivedDetail 200
    if(-not $archivedDetail.Data.isArchived -or -not $archivedDetail.Data.archivedAt) {throw 'Archive timestamp missing'}
    $archiveList=CallApi 'GET' '/api/patients?archived=true&pageSize=100' 'Admin'
    Check 'admin views archived list' $archiveList 200
    if(-not (@($archiveList.Data.items) | Where-Object id -EQ $tempId)){throw 'Archived record not listed'}
    Write-Output "PASS total assertions: $counter"
}
finally {
    foreach($id in $created){
        if($id -notmatch '^[0-9a-fA-F-]{36}$'){throw 'Unsafe test cleanup identifier'}
        & sqlcmd -S '.\SSQL' -d 'SmartHospitalDevelopmentDb' -E -b -Q "DELETE FROM dbo.PatientArchiveEvents WHERE PatientId = '$id'; DELETE FROM dbo.Patients WHERE Id = '$id';" | Out-Null
        if ($LASTEXITCODE -ne 0){throw 'Test cleanup failed'}
    }
    Write-Output ('CLEANED_UP_TEST_PATIENTS='+$created.Count)
}
