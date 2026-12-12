param([Parameter(Mandatory=$true)][string]$Name)
$s = Get-ChildItem "$env:USERPROFILE\Downloads" -Filter *.mp3 |
     Where-Object { $_.Name -notmatch '^\d_' -and $_.Name -notmatch '^sample' } |
     Sort-Object LastWriteTime -Descending | Select-Object -First 1
if(-not $s){ Write-Host "В загрузках нет mp3"; exit 1 }
$u = "$env:USERPROFILE\Downloads\_used"
New-Item -ItemType Directory -Path $u -Force | Out-Null
Copy-Item $s.FullName "assets\audio\$Name.mp3" -Force
Move-Item $s.FullName $u -Force
Write-Host ("OK  {0}.mp3  <-  {1}  {2} KB" -f $Name, $s.Name, [math]::Round($s.Length/1KB))
