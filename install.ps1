
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; Set-Location $PSScriptRoot
$V='37.2.0'; $F="electron-v$V-win32-x64.zip"; $U="https://github.com/electron/electron/releases/download/v$V"
if(-not (Test-Path electron\electron.exe)){
  iwr "$U/$F" -OutFile $F -UseBasicParsing; iwr "$U/SHASUMS256.txt" -OutFile sums.txt -UseBasicParsing
  $line=Select-String -Path sums.txt -SimpleMatch $F | select -First 1
  if(($line.Line -split '\s+')[0] -ne (Get-FileHash $F).Hash){ throw 'Контрольная сумма не совпала' }
  Expand-Archive $F electron; Remove-Item $F,sums.txt
}
$s=(New-Object -ComObject WScript.Shell).CreateShortcut("$([Environment]::GetFolderPath('Desktop'))\Cloak.lnk")
$s.TargetPath="$PSScriptRoot\electron\electron.exe"; $s.Arguments="`"$PSScriptRoot`""; $s.Save()
'Готово. Ярлык Cloak на рабочем столе.'
