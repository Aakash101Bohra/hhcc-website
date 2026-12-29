# Run this script from PowerShell:
#   .\setup-local.ps1

$ErrorActionPreference = "Stop"

$projectUrl = "https://zairdptgykgcmdodfmsd.supabase.co"
$publishableKey = "sb_publishable_ucb70KtAqn6TLmcW42RhMg_cvZBJfmE"

$projectDirectory = $PSScriptRoot
$configPath = Join-Path $projectDirectory "supabase-config.js"

$configContent = @"
"use strict";

window.HOPALONG_SUPABASE = Object.freeze({
  url: "$projectUrl",
  publishableKey: "$publishableKey"
});
"@

Write-Host "HHCC local setup" -ForegroundColor Cyan
Write-Host ""

Set-Content -Path $configPath -Value $configContent -Encoding utf8
Write-Host "[OK] Created supabase-config.js" -ForegroundColor Green

try {
    $response = Invoke-RestMethod `
        -Uri "$projectUrl/auth/v1/settings" `
        -Headers @{ apikey = $publishableKey } `
        -TimeoutSec 15

    if ($null -ne $response) {
        Write-Host "[OK] Supabase configuration is reachable" -ForegroundColor Green
    }
}
catch {
    Write-Warning "Could not verify the Supabase connection. Check your internet connection."
}

$codeCommand = Get-Command code -ErrorAction SilentlyContinue
if (-not $codeCommand) {
    $possibleCodePath = Join-Path $env:LOCALAPPDATA "Programs\Microsoft VS Code\bin\code.cmd"
    if (Test-Path $possibleCodePath) {
        $codeCommand = Get-Item $possibleCodePath
    }
}

if (-not $codeCommand) {
    Write-Warning "VS Code was not found. Install it, then open this project folder."
}
else {
    $codeExecutable = $codeCommand.Source
    if (-not $codeExecutable) {
        $codeExecutable = $codeCommand.FullName
    }

    $extensions = & $codeExecutable --list-extensions 2>$null
    if ($extensions -notcontains "ritwickdey.liveserver") {
        Write-Host "Installing the Live Server extension..." -ForegroundColor Yellow
        & $codeExecutable --install-extension ritwickdey.LiveServer
    }

    Write-Host "[OK] Live Server extension is available" -ForegroundColor Green
    Write-Host "Opening the project in VS Code..." -ForegroundColor Cyan
    & $codeExecutable $projectDirectory
}

Write-Host ""
Write-Host "Next step: in VS Code, right-click index.html and choose 'Open with Live Server'."
Write-Host "Then visit: http://127.0.0.1:5500/index.html"
