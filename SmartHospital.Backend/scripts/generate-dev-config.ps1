$ErrorActionPreference = 'Stop'
$root=(Split-Path -Parent $PSScriptRoot)
$dest=Join-Path $root 'src\SmartHospital.API\appsettings.Development.local.json'
if (Test-Path $dest) { Write-Output 'Local development credentials already exist; no changes.'; exit 0 }
function NewPassword {
    $bytes=New-Object byte[] 24
    $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
    return 'Aa1!' + [Convert]::ToBase64String($bytes)
}
$bytes=New-Object byte[] 48
$rng=[System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
$users=@(
    @{Role='Doctor';Email='doctor.demo@smarthospital.local';FullName='Demo Physician';Password=(NewPassword)}
    @{Role='Nurse';Email='nurse.demo@smarthospital.local';FullName='Demo Nurse';Password=(NewPassword)}
    @{Role='Receptionist';Email='reception.demo@smarthospital.local';FullName='Demo Receptionist';Password=(NewPassword)}
    @{Role='Admin';Email='admin.demo@smarthospital.local';FullName='Demo Administrator';Password=(NewPassword)}
)
$data=@{Jwt=@{SigningKey=([Convert]::ToBase64String($bytes))};DevStaffAccounts=$users}
$json=$data | ConvertTo-Json -Depth 8
[System.IO.File]::WriteAllText($dest,$json,[System.Text.UTF8Encoding]::new($false))
Write-Output ('CREATED_LOCAL_DEVELOPMENT_CONFIG=' + $dest)
Write-Output 'Development credentials were generated locally and are not printed.'
