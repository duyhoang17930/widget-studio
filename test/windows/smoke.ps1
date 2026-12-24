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
$ErrorActionPreference = "Continue"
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
"--- click pause on the music widget"
Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, System.IntPtr e);'
[W.U]::SetCursorPos(199, 700) | Out-Null; Start-Sleep 1; [W.U]::mouse_event(2,0,0,0,0); [W.U]::mouse_event(4,0,0,0,0); Start-Sleep 3
Get-Content smoke\player.log | Select-String "action"
if (-not (Select-String -Path smoke\player.log -Pattern "action pause" -Quiet)) { $failed += "click" }
function Count { @(Get-Process "Widget Studio" -ErrorAction SilentlyContinue).Count }
"--- maximized window: processes before $(Count) (audio capture stops while paused)"
$before = Count
$note = Start-Process notepad -WindowStyle Maximized -PassThru; Start-Sleep 6
"after $(Count)"; if ((Count) -ge $before) { $failed += "pause" }
Get-Process notepad* | Stop-Process -Force; Start-Sleep 5
"closed again $(Count)"; if ((Count) -lt $before) { $failed += "resume" }
"--- show desktop"
$shell = New-Object -ComObject Shell.Application
$shell.ToggleDesktop(); Start-Sleep 3; Shot showdesktop
node test\windows\desktop.js; if ($LASTEXITCODE) { $failed += "showdesktop" }
$shell.ToggleDesktop(); Start-Sleep 1
"--- explorer restart"
Stop-Process -Name explorer -Force; Start-Sleep 8
if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer }
Start-Sleep 20; "first process exited: $($app.HasExited) code $($app.ExitCode), running now: $(Count)"; (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2; Shot explorer
node test\windows\desktop.js; if ($LASTEXITCODE) { $failed += "explorer" }
"--- video wallpaper"
Stop-Process -Name "Widget Studio" -Force -ErrorAction SilentlyContinue; Start-Sleep 12
"after a forced stop, running: $(Count), helpers: $(@(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object CommandLine -match 'media.ps1').Count)"; if (Count) { $failed += "came back uninvited" }
$clip = "$pwd\smoke-data\Video ẩn #1.mp4"; Copy-Item test\windows\clip.mp4 $clip
node test\windows\config.js $env:WIDGET_STUDIO_DATA $clip
$app = Start-Process $exe "--hidden" -PassThru -RedirectStandardOutput smoke\app.log -RedirectStandardError smoke\app.err
Start-Sleep 10; Shot video
Start-Process $exe; Start-Sleep 8; Shot studio
"--- media"; node test\windows\media.js; if ($LASTEXITCODE) { $failed += "media" }
"--- player"; Get-Content smoke\player.log
"--- app output"; Get-Content smoke\app.log, smoke\app.err
if ($app.HasExited) { $failed += "app exited" }
"--- uninstall"
Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue; Start-Sleep 2
Start-Process (Join-Path (Split-Path $exe) "Uninstall Widget Studio.exe") "/S" -Wait; Start-Sleep 6
"still there: $(Test-Path $exe)"
Stop-Process -Id $player.Id -Force -ErrorAction SilentlyContinue
if ($failed) { "FAILED: $failed"; exit 1 }
