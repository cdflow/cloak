$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
$D="$env:LOCALAPPDATA\Cloak"; $V='37.2.0'; $F="electron-v$V-win32-x64.zip"; $U="https://github.com/electron/electron/releases/download/v$V"
New-Item -Force -ItemType Directory "$D\app","$D\bin" | Out-Null
iwr 'https://github.com/cdflow/cloak/archive/refs/heads/main.tar.gz' -OutFile "$D\app.tar.gz" -UseBasicParsing
tar -xzf "$D\app.tar.gz" -C "$D\app" --strip-components=1; Remove-Item "$D\app.tar.gz"
if(-not (Test-Path "$D\electron\electron.exe")){
  iwr "$U/$F" -OutFile "$D\$F" -UseBasicParsing; iwr "$U/SHASUMS256.txt" -OutFile "$D\sums.txt" -UseBasicParsing
  $line=Select-String -Path "$D\sums.txt" -SimpleMatch $F | Select-Object -First 1
  if(($line.Line -split '\s+')[0] -ne (Get-FileHash "$D\$F").Hash){ throw 'Контрольная сумма не совпала' }
  Expand-Archive "$D\$F" "$D\electron" -Force; Remove-Item "$D\$F","$D\sums.txt"
}
@'
@echo off
if "%1"=="tor" goto cli
start "" "%~dp0..\electron\electron.exe" "%~dp0..\app"
exit /b
:cli
setlocal
set ELECTRON_RUN_AS_NODE=1
"%~dp0..\electron\electron.exe" "%~dp0..\app\cli.js" %*
'@ | Set-Content "$D\bin\cloak.cmd" -Encoding ASCII
$p=[Environment]::GetEnvironmentVariable('Path','User')
if($p -notlike "*$D\bin*"){ [Environment]::SetEnvironmentVariable('Path',"$p;$D\bin",'User') }
$env:Path+=";$D\bin"
foreach($dir in [Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs')){
  $s=(New-Object -ComObject WScript.Shell).CreateShortcut("$dir\Cloak.lnk")
  $s.TargetPath="$D\electron\electron.exe"; $s.Arguments="`"$D\app`""; $s.Save()
}
& "$D\bin\cloak.cmd" tor get
'Готово. Запуск: cloak'
