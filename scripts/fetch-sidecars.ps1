$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$BinDir = Join-Path $Root "src-tauri\bin"
$TmpDir = Join-Path $Root "_tmp_sidecars"

New-Item -ItemType Directory -Force -Path $BinDir, $TmpDir | Out-Null

Write-Host "[1/2] Baixando yt-dlp.exe oficial..." -ForegroundColor Cyan
Invoke-WebRequest -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -OutFile (Join-Path $BinDir "yt-dlp.exe")

Write-Host "[2/2] Baixando FFmpeg essentials (Windows x64)..." -ForegroundColor Cyan
$FfZip = Join-Path $TmpDir "ffmpeg.zip"
Invoke-WebRequest -Uri "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" -OutFile $FfZip
$FfExtract = Join-Path $TmpDir "ffmpeg_out"
Expand-Archive -Path $FfZip -DestinationPath $FfExtract -Force
$SrcBin = Get-ChildItem -Path $FfExtract -Recurse -Directory -Filter "bin" | Select-Object -First 1
if ($SrcBin) {
    Copy-Item -Path (Join-Path $SrcBin.FullName "ffmpeg.exe") -Destination $BinDir -Force
    Copy-Item -Path (Join-Path $SrcBin.FullName "ffprobe.exe") -Destination $BinDir -Force
}

Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "Sidecars prontos em src-tauri\bin\!" -ForegroundColor Green
