# 一键出图：起静态服务器 → 起 headless Chrome → CDP 截图 + 抓控制台 → 收尾
param(
  [string]$Out = 'shot',
  [int]$Wait = 6000,
  [string]$Url = 'http://127.0.0.1:4173/',
  [string[]]$Eval = @(),
  [switch]$KeepChrome,
  [switch]$NoCanvas
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$node = 'C:\Users\15333\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 9222

# 服务器
$up = $false
try { $up = (Invoke-WebRequest 'http://127.0.0.1:4173/' -UseBasicParsing -TimeoutSec 1).StatusCode -eq 200 } catch {}
if (-not $up) {
  $srv = Start-Process -FilePath $node -ArgumentList @("$root\tools\serve.mjs", $root, '4173') -PassThru -WindowStyle Hidden
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 250
    try { if ((Invoke-WebRequest 'http://127.0.0.1:4173/' -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200) { $up = $true; break } } catch {}
  }
}
if (-not $up) { throw 'static server did not start' }

# 浏览器
Get-Process -Name chrome -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $chrome } | ForEach-Object {
  $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)" -ErrorAction SilentlyContinue).CommandLine
  if ($cmd -and $cmd -match 'remote-debugging-port=9222') { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
}
$chr = Start-Process -FilePath $chrome -ArgumentList @(
  '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  "--remote-debugging-port=$port", "--user-data-dir=$env:TEMP\chr-cdp",
  '--window-size=1600,900', '--hide-scrollbars', $Url) -PassThru
Start-Sleep -Seconds 3

$cdpArgs = @("$root\tools\cdp.mjs", "--port=$port", '--match=4173', "--out=$root\shots\$Out.png", "--wait=$Wait")
if (-not $NoCanvas) { $cdpArgs += "--canvas-out=$root\shots\$Out.canvas.png" }
foreach ($e in $Eval) { $cdpArgs += "--eval=$e" }

& $node @cdpArgs

if (-not $KeepChrome) { Stop-Process -Id $chr.Id -Force -ErrorAction SilentlyContinue }
