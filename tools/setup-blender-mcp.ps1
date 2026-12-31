# Installs and enables the MCP for Blender add-on. Close Blender before running.
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$env:DISABLE_TELEMETRY = 'true'

if (Get-Command blender.exe -ErrorAction SilentlyContinue) {
    $blender = 'blender.exe'
} else {
    $blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
}
if (Get-Process blender -ErrorAction SilentlyContinue) {
    Write-Host 'SETUP_FAILED: close Blender first, then run this again.'
    exit 1
}

# A fresh Blender install has no user add-ons folder until it is created.
$env:BLENDERMCP_ADDONS_DIR = Join-Path $env:APPDATA 'Blender Foundation\Blender\5.3\scripts\addons'
New-Item -ItemType Directory -Force $env:BLENDERMCP_ADDONS_DIR | Out-Null

uvx --version
uvx mcp-for-blender install-addon
if ($LASTEXITCODE -ne 0) { Write-Host 'SETUP_FAILED: install-addon'; exit 1 }

& $blender --background --python-exit-code 1 --python "$PSScriptRoot\enable_blender_mcp.py"
if ($LASTEXITCODE -ne 0) { Write-Host 'SETUP_FAILED: enable add-on'; exit 1 }
Write-Host 'SETUP_OK'
