# scripts/build-deploy-zips.ps1
# Empacota as pastas /landing e /app em arquivos .zip prontos para upload no Gerenciador de Arquivos da Hostinger
# (Exclui automaticamente app/config.php para nunca empacotar credenciais locais por acidente)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$LandingDir = Join-Path $RootDir "landing"
$AppDir = Join-Path $RootDir "app"
$LandingZip = Join-Path $RootDir "landing-deploy.zip"
$AppZip = Join-Path $RootDir "app-deploy.zip"

if (Test-Path $LandingZip) { Remove-Item $LandingZip -Force }
if (Test-Path $AppZip) { Remove-Item $AppZip -Force }

Compress-Archive -Path "$LandingDir\*" -DestinationPath $LandingZip -Force

$AppItems = Get-ChildItem -Path $AppDir | Where-Object { $_.Name -ne 'config.php' }
Compress-Archive -Path $AppItems.FullName -DestinationPath $AppZip -Force

Write-Output "Pacotes gerados com sucesso (app/config.php excluido por seguranca):"
Get-Item $LandingZip, $AppZip | Select-Object Name, Length, LastWriteTime
