$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$blood = Get-Command blood -ErrorAction SilentlyContinue
if (-not $blood) {
    throw "Blood compiler not found. Install Blood from https://github.com/anomalyco/blood and reopen PowerShell."
}
New-Item -ItemType Directory -Force -Path "resources/blood" | Out-Null
blood check satcommand.blood
if ($LASTEXITCODE -ne 0) { throw "Blood check failed." }
blood test satcommand.blood
if ($LASTEXITCODE -ne 0) { throw "Blood tests failed." }
blood build satcommand.main -o resources/blood/satcommand-core.exe
if ($LASTEXITCODE -ne 0) { throw "Blood build failed." }
Write-Host "Built resources/blood/satcommand-core.exe"
