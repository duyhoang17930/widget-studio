# Installs the built app on a Windows desktop, looks at it, and removes it again.
$out = New-Item -ItemType Directory -Force smoke
function Shot($name) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $i = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size)
  $i.Save("$out\$name.png")
}
$failed = @()
if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer; Start-Sleep 5 }
(New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2
Shot before
$player = Start-Process node_modules\electron\dist\electron.exe test\windows\player.js -PassThru -RedirectStandardOutput smoke\player.log
Start-Sleep 5
Start-Process (Get-Item dist\widget-studio-setup-*.exe).FullName "/S" -Wait
$exe = "$env:LOCALAPPDATA\Programs\widget-studio\Widget Studio.exe"
if (-not (Test-Path $exe)) { $exe = (Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter "Widget Studio.exe" | Select-Object -First 1).FullName }
"installed: $exe"
$env:WIDGET_STUDIO_DATA = "$pwd\smoke-data"
node test\windows\config.js $env:WIDGET_STUDIO_DATA
$app = Start-Process $exe "--hidden" -PassThru -RedirectStandardOutput smoke\app.log -RedirectStandardError smoke\app.err
Start-Sleep 15
Shot desktop
"--- windows"; node test\windows\desktop.js; if ($LASTEXITCODE) { $failed += "layers" }
"--- autostart"; Get-ItemProperty HKCU:\Software\Microsoft\Windows\CurrentVersion\Run | Format-List *idget*, electron* 
"--- memory"; Get-Process "Widget Studio" | Select-Object Id, @{n="PrivateMB";e={[int]($_.PrivateMemorySize64/1MB)}}, @{n="WorkingMB";e={[int]($_.WorkingSet64/1MB)}} | Format-Table
Start-Process $exe; Start-Sleep 8
Shot studio
"--- media"; node test\windows\media.js; if ($LASTEXITCODE) { $failed += "media" }
"--- player"; Get-Content smoke\player.log
"--- app output"; Get-Content smoke\app.log, smoke\app.err
if ($app.HasExited) { $failed += "app exited" }
Stop-Process -Id $app.Id, $player.Id -Force -ErrorAction SilentlyContinue
if ($failed) { "FAILED: $failed"; exit 1 }
