param([Parameter(Mandatory = $true)][string]$Destination)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($Destination)
$backend = Join-Path $root 'SmartHospital.Backend'
if ((Test-Path $backend) -or (Test-Path (Join-Path $root 'SmartHospital.Frontend'))) { throw 'Safety check failed: project destination exists; not overwriting.' }
New-Item -ItemType Directory -Path $backend | Out-Null
Set-Location $backend
function Must([string]$title) { if ($LASTEXITCODE -ne 0) { throw "$title failed with exit code $LASTEXITCODE" } }
dotnet new sln -n SmartHospital
Must 'solution'
dotnet new classlib -n SmartHospital.Domain -f net8.0 -o 'src\SmartHospital.Domain' --no-restore
Must 'domain'
dotnet new classlib -n SmartHospital.Application -f net8.0 -o 'src\SmartHospital.Application' --no-restore
Must 'application'
dotnet new classlib -n SmartHospital.Infrastructure -f net8.0 -o 'src\SmartHospital.Infrastructure' --no-restore
Must 'infrastructure'
dotnet new webapi -n SmartHospital.API -f net8.0 -o 'src\SmartHospital.API' --no-https --use-controllers --no-restore
Must 'api'
dotnet new xunit -n SmartHospital.Tests -f net8.0 -o 'tests\SmartHospital.Tests' --no-restore
Must 'tests'
$projs = @('src\SmartHospital.Domain','src\SmartHospital.Application','src\SmartHospital.Infrastructure','src\SmartHospital.API','tests\SmartHospital.Tests')
foreach ($proj in $projs) { $n=Split-Path $proj -Leaf; dotnet sln add "$proj\$n.csproj"; Must "sln $n" }
dotnet add 'src\SmartHospital.Application\SmartHospital.Application.csproj' reference 'src\SmartHospital.Domain\SmartHospital.Domain.csproj'
Must 'application reference'
dotnet add 'src\SmartHospital.Infrastructure\SmartHospital.Infrastructure.csproj' reference 'src\SmartHospital.Application\SmartHospital.Application.csproj'
Must 'infrastructure reference'
dotnet add 'src\SmartHospital.API\SmartHospital.API.csproj' reference 'src\SmartHospital.Application\SmartHospital.Application.csproj' 'src\SmartHospital.Infrastructure\SmartHospital.Infrastructure.csproj'
Must 'api references'
dotnet add 'tests\SmartHospital.Tests\SmartHospital.Tests.csproj' reference 'src\SmartHospital.Application\SmartHospital.Application.csproj'
Must 'test reference'
dotnet add 'src\SmartHospital.Application\SmartHospital.Application.csproj' package MediatR --version 12.5.0 --no-restore
Must 'MediatR'
dotnet add 'src\SmartHospital.Application\SmartHospital.Application.csproj' package FluentValidation --version 11.11.0 --no-restore
Must 'FluentValidation'
dotnet add 'src\SmartHospital.Infrastructure\SmartHospital.Infrastructure.csproj' package Microsoft.EntityFrameworkCore.SqlServer --version 8.0.34 --no-restore
Must 'EF SQL Server'
dotnet add 'src\SmartHospital.Infrastructure\SmartHospital.Infrastructure.csproj' package Microsoft.EntityFrameworkCore.Design --version 8.0.34 --no-restore
Must 'EF Design'
dotnet add 'src\SmartHospital.API\SmartHospital.API.csproj' package Swashbuckle.AspNetCore --version 6.6.2 --no-restore
Must 'Swagger'
Write-Output 'BACKEND_SCAFFOLD_COMPLETED'
