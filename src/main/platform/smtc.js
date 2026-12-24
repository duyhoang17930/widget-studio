// Reads "now playing" from Windows' media controls through one long-lived PowerShell process:
// each request is a line on stdin, each answer one line of JSON.
// The same process brings the app back after an Explorer restart: Explorer destroys the windows
// living inside its desktop, and that takes Electron down with it.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$explorer = Get-Process explorer -ErrorAction SilentlyContinue | Select-Object -First 1
$quit = $false
$out = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), (New-Object System.Text.UTF8Encoding($false)))
$out.AutoFlush = $true
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation${"`"}1' })[0]
function Await($op, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  if (-not $task.Wait(2500)) { throw 'timeout' }
  $task.Result
}
$ManagerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$PropsType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$StreamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$manager = Await ($ManagerType::RequestAsync()) $ManagerType
$covers = @{}
function Cover($ref) {
  try {
    $stream = Await ($ref.OpenReadAsync()) $StreamType
    $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
    $memory = New-Object System.IO.MemoryStream
    $net.CopyTo($memory)
    $net.Dispose()
    if ($memory.Length -gt 8MB) { return '' }
    'data:' + $stream.ContentType + ';base64,' + [Convert]::ToBase64String($memory.ToArray())
  } catch { '' }
}
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $players = @()
  try {
    $request = $line | ConvertFrom-Json
    if ($request.quit) { $quit = $true; break }
    foreach ($session in $manager.GetSessions()) {
      $id = $session.SourceAppUserModelId
      if ($request.action) {
        if ($id -ne $request.player) { continue }
        switch ($request.action) {
          'play-pause' { $null = Await ($session.TryTogglePlayPauseAsync()) ([bool]) }
          'next' { $null = Await ($session.TrySkipNextAsync()) ([bool]) }
          'previous' { $null = Await ($session.TrySkipPreviousAsync()) ([bool]) }
          'seek' { $null = Await ($session.TryChangePlaybackPositionAsync([long]($request.value * 1e7))) ([bool]) }
        }
        break
      }
      try {
        $p = Await ($session.TryGetMediaPropertiesAsync()) $PropsType
        $t = $session.GetTimelineProperties()
        $status = $session.GetPlaybackInfo().PlaybackStatus.ToString()
        $position = $t.Position.TotalSeconds
        if ($status -eq 'Playing' -and $t.LastUpdatedTime.Year -gt 2000) { $position += ([DateTimeOffset]::Now - $t.LastUpdatedTime).TotalSeconds }
        $key = $id + '|' + $p.Title + '|' + $p.Artist
        if ($p.Thumbnail -and -not $covers[$id + $key]) {
          if ($covers.Count -gt 8) { $covers.Clear() }
          $covers[$id + $key] = Cover $p.Thumbnail
        }
        $art = $covers[$id + $key]
        # The picture is large, so it is sent once per song.
        $isNew = $art -and $request.have -ne $key
        $players += @{ player = $id; status = $status; position = $position; length = $t.EndTime.TotalSeconds
          title = [string]$p.Title; artist = [string]$p.Artist; album = [string]$p.AlbumTitle; key = $key; hasArt = [bool]$art; art = $(if ($isNew) { $art } else { '' }) }
      } catch {}
    }
  } catch {}
  $out.WriteLine((ConvertTo-Json -Compress -InputObject @($players)))
}
Remove-Item -Recurse -Force $PSScriptRoot -ErrorAction SilentlyContinue
if (-not $quit -and $env:WIDGET_STUDIO_EXE -and $explorer -and $explorer.HasExited) {
  for ($i = 0; $i -lt 60 -and -not (Get-Process explorer -ErrorAction SilentlyContinue); $i++) { Start-Sleep 1 }
  Start-Sleep 4
  Start-Process $env:WIDGET_STUDIO_EXE $env:WIDGET_STUDIO_ARGS
}
`;

class Smtc {
  constructor(relaunch = {}) { this.env = relaunch; }
  queue = [];
  art = { key: null, src: "" };
  start() {
    // A file, because the script is too long for a command line.
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "widget-studio-")), "media.ps1");
    fs.writeFileSync(file, "\ufeff" + SCRIPT);
    const shell = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    // Node ends its direct children together with itself. Going through cmd lets PowerShell outlive the app.
    const command = '""%WIDGET_STUDIO_SHELL%" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%WIDGET_STUDIO_SCRIPT%""';
    const proc = (this.proc = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", command], { windowsHide: true, windowsVerbatimArguments: true,
      env: { ...process.env, ...this.env, WIDGET_STUDIO_SHELL: shell, WIDGET_STUDIO_SCRIPT: file } }));
    let text = "", ended = false;
    this.errors = "";
    proc.stdout.setEncoding("utf8").on("data", (chunk) => {
      text += chunk;
      for (let at; (at = text.indexOf("\n")) >= 0; text = text.slice(at + 1)) {
        const next = this.queue.shift();
        if (next) next(text.slice(0, at));
      }
    });
    proc.stderr.setEncoding("utf8").on("data", (chunk) => { this.errors = (this.errors + chunk).slice(-2000); });
    proc.stdin.on("error", () => {});
    const end = () => {
      if (ended) return;
      ended = true;
      fs.rmSync(path.dirname(file), { recursive: true, force: true });
      if (this.proc === proc) { this.proc = null; this.failedAt = Date.now(); }
      for (const next of this.queue.splice(0)) next("[]");
    };
    proc.on("error", end);
    proc.on("exit", end);
  }
  ask(request) {
    if (!this.proc) {
      if (this.failedAt && Date.now() - this.failedAt < 15000) return Promise.resolve([]);
      this.start();
    }
    return new Promise((resolve) => {
      this.queue.push((line) => { try { resolve(JSON.parse(line)); } catch { resolve([]); } });
      this.proc.stdin.write(JSON.stringify(request) + "\n");
    });
  }
  async poll() {
    const players = await this.ask({ have: this.art.key });
    return players.map((p) => {
      if (p.art) this.art = { key: p.key, src: p.art };
      return { ...p, art: p.hasArt && this.art.key === p.key ? this.art.src : "" };
    });
  }
  control(player, action, value) { return this.ask({ player, action, value }); }
  stop() { if (this.proc) this.proc.stdin.end('{"quit":true}\n'); }
}
module.exports = { Smtc };
