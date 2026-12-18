$ErrorActionPreference = "Stop"
$binDir = Join-Path $PSScriptRoot "..\src-tauri\bin"
New-Item -ItemType Directory -Force -Path $binDir | Out-Null

Write-Host "Baixando yt-dlp.exe..."
Invoke-WebRequest -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -OutFile (Join-Path $binDir "yt-dlp.exe")

Write-Host "Baixando FFmpeg essentials..."
$ffZip = Join-Path $env:TEMP "ffmpeg-essentials.zip"
$ffExtract = Join-Path $env:TEMP "ffmpeg-extract"
Invoke-WebRequest -Uri "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" -OutFile $ffZip
if (Test-Path $ffExtract) { Remove-Item -Recurse -Force $ffExtract }
Expand-Archive -Path $ffZip -DestinationPath $ffExtract -Force

$ffmpegExe = Get-ChildItem -Path $ffExtract -Recurse -Filter "ffmpeg.exe" | Select-Object -First 1
$ffprobeExe = Get-ChildItem -Path $ffExtract -Recurse -Filter "ffprobe.exe" | Select-Object -First 1

if ($ffmpegExe) { Copy-Item $ffmpegExe.FullName -Destination (Join-Path $binDir "ffmpeg.exe") -Force }
if ($ffprobeExe) { Copy-Item $ffprobeExe.FullName -Destination (Join-Path $binDir "ffprobe.exe") -Force }

Remove-Item -Force $ffZip -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force $ffExtract -ErrorAction SilentlyContinue
Write-Host "Sidecars prontos em $binDir"
