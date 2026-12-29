
param([string]$cmd)
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'
$D="$HOME\.cloak"; $T="$D\tor\tor\tor.exe"; $Base='https://dist.torproject.org/torbrowser'
function Get-Tor {
  $V=$env:TOR_VERSION
  if(-not $V){ $V=[regex]::Matches((iwr "$Base/" -UseBasicParsing).Content,'href="(\d+\.\d+(\.\d+)?)/"') | %{$_.Groups[1].Value} | sort {[version]$_} | select -Last 1 }
  $F="tor-expert-bundle-windows-x86_64-$V.tar.gz"; New-Item -Force -ItemType Directory "$D\tor" | Out-Null
  iwr "$Base/$V/$F" -OutFile "$D\$F" -UseBasicParsing
  $sum="$D\sums.txt"; iwr "$Base/$V/sha256sums-signed-build.txt" -OutFile $sum -UseBasicParsing
  $line=Select-String -Path $sum -SimpleMatch $F | select -First 1
  if(-not $line -or ($line.Line -split '\s+')[0] -ne (Get-FileHash "$D\$F").Hash){ throw 'Контрольная сумма не совпала' }
  tar -xzf "$D\$F" -C "$D\tor"; Remove-Item "$D\$F",$sum; "Tor $V установлен"
}
function Stop-Tor { Get-Process tor -ErrorAction SilentlyContinue | ?{$_.Path -eq $T} | Stop-Process; 'Остановлен' }
function Start-Tor {
  if(-not (Test-Path $T)){ Get-Tor }
  Start-Process $T -ArgumentList '--SocksPort','9250','--DataDirectory',"`"$D\data`"" -WindowStyle Hidden
  'Tor запускается, SOCKS5 127.0.0.1:9250'
}
switch($cmd){
  'get'{Get-Tor} 'start'{Start-Tor} 'stop'{Stop-Tor} 'restart'{Stop-Tor; sleep 2; Start-Tor}
  'status'{curl.exe -s --socks5-hostname 127.0.0.1:9250 https://check.torproject.org/api/ip}
  default{'Команды: get start stop restart status'}
}
