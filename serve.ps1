# Tiny local preview server. Run it, then open http://localhost:4173
param([int]$Port = 4173)
$root = $PSScriptRoot
$types = @{ '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.json' = 'application/json'; '.ico' = 'image/x-icon'; '.webp' = 'image/webp'; '.webm' = 'video/webm'; '.mp4' = 'video/mp4'; '.mp3' = 'audio/mpeg' }
# A stand-in for the live chat service (api/chat.js), kept in memory, so the chat can be tried on this
# computer. It forgets everything when this window is closed, and it does not check who is signed in.
$chats = @{}; $order = New-Object System.Collections.ArrayList; $adminSeen = [datetime]::MinValue
function Now-Ms { [long]([datetime]::UtcNow - [datetime]'1970-01-01').TotalMilliseconds }
function Send-Json($ctx, $obj, [int]$status = 200) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $obj -Depth 6 -Compress))
  $ctx.Response.StatusCode = $status
  $ctx.Response.ContentType = 'application/json; charset=utf-8'
  $ctx.Response.Headers.Add('Cache-Control', 'no-store')
  $ctx.Response.ContentLength64 = $bytes.Length
  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
}
function Invoke-Chat($ctx) {
  $q = $ctx.Request.QueryString; $method = $ctx.Request.HttpMethod; $id = $q['id']
  if ($method -eq 'GET' -and -not $id -and -not $q['list']) { Send-Json $ctx @{ live = $true }; return }
  if ($method -eq 'GET' -and $q['list']) {
    $script:adminSeen = [datetime]::UtcNow
    $out = @()
    foreach ($cid in $order) { $c = $chats[$cid]; if ($c) { $out += @{ id = $cid; name = $c.name; email = $c.email; start = $c.start; last = $c.last; lastText = $c.lastText; lastWho = $c.lastWho; unread = [Math]::Max(0, $c.msgs.Count - $c.read); here = (([datetime]::UtcNow - $c.seen).TotalSeconds -lt 12) } } }
    Send-Json $ctx @{ chats = @($out) }; return
  }
  if ($method -eq 'GET') {
    $c = $chats[$id]; $after = 0; [void][int]::TryParse($q['after'], [ref]$after)
    if (-not $c) { Send-Json $ctx @{ messages = @(); next = $after; online = $false; gone = $true }; return }
    $asAdmin = [bool]$q['admin']; $msgs = @()
    for ($i = $after; $i -lt $c.msgs.Count; $i++) { if ($asAdmin -or $c.msgs[$i].w -ne 's') { $msgs += $c.msgs[$i] } }
    if ($asAdmin) { $script:adminSeen = [datetime]::UtcNow; $c.read = $c.msgs.Count; $online = (([datetime]::UtcNow - $c.seen).TotalSeconds -lt 12) }
    else { $c.seen = [datetime]::UtcNow; $online = (([datetime]::UtcNow - $adminSeen).TotalSeconds -lt 25) }
    Send-Json $ctx @{ messages = @($msgs); next = $c.msgs.Count; online = $online; gone = $false }; return
  }
  if ($method -eq 'DELETE') { $chats.Remove($id); $order.Remove($id); Send-Json $ctx @{ ok = $true }; return }
  $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
  $b = $reader.ReadToEnd() | ConvertFrom-Json
  $text = ([string]$b.text).Trim(); $now = Now-Ms
  if ($b.action -eq 'start') {
    $cid = -join ((1..24) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
    if (-not $text) { $text = 'Asked to talk to you.' }
    $nm = [string]$b.name; if (-not $nm) { $nm = 'Visitor ' + $cid.Substring(0, 4).ToUpper() }
    $c = @{ name = $nm; email = [string]$b.email; start = $now; last = $now; lastText = $text; lastWho = 'v'; read = 0; seen = [datetime]::UtcNow; msgs = (New-Object System.Collections.ArrayList) }
    if ($b.context) { [void]$c.msgs.Add(@{ w = 's'; t = $now; x = [string]$b.context }) }
    [void]$c.msgs.Add(@{ w = 'v'; t = $now; x = $text })
    $chats[$cid] = $c; $order.Insert(0, $cid)
    Send-Json $ctx @{ id = $cid; next = $c.msgs.Count }; return
  }
  $c = $chats[[string]$b.id]
  if (-not $c) { Send-Json $ctx @{ error = 'That chat has ended' } 404; return }
  $who = if ($b.action -eq 'reply') { 'a' } else { 'v' }
  [void]$c.msgs.Add(@{ w = $who; t = $now; x = $text }); $c.last = $now; $c.lastText = $text; $c.lastWho = $who
  if ($who -eq 'a') { $c.read = $c.msgs.Count }
  $order.Remove([string]$b.id); $order.Insert(0, [string]$b.id)
  Send-Json $ctx @{ next = $c.msgs.Count }
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Portfolio running at http://localhost:$Port  (Ctrl+C to stop)"
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
      $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ($rel -eq 'api/chat') { Invoke-Chat $ctx; continue }
      if ($rel -eq '') { $rel = 'index.html' }
      $path = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
      # a page can be opened without ".html", e.g. /sofia
      $bare = $rel.TrimEnd('/')
      if (-not (Test-Path $path -PathType Leaf) -and $bare -and -not [System.IO.Path]::GetExtension($bare)) { $path = [System.IO.Path]::GetFullPath((Join-Path $root "$bare.html")) }
      if ($path.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $path -PathType Leaf)) {
        $bytes = [System.IO.File]::ReadAllBytes($path)
        $ext = [System.IO.Path]::GetExtension($path).ToLower()
        if ($types.ContainsKey($ext)) { $ctx.Response.ContentType = $types[$ext] } else { $ctx.Response.ContentType = 'application/octet-stream' }
        $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $ctx.Response.StatusCode = 404
      }
    } catch {
      try { $ctx.Response.StatusCode = 500 } catch {}
    } finally {
      try { $ctx.Response.Close() } catch {}
    }
  }
} finally {
  $listener.Stop()
}
