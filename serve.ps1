# Tiny local web server for the Archive site.
# Browsers block ES modules and textures on file:// pages, so the site
# must be viewed over http. Run this (or start.bat), and the site opens
# at http://localhost:8420 — press Ctrl+C in this window to stop.

$port = 8420
$root = $PSScriptRoot

$mime = @{
    ".html"  = "text/html; charset=utf-8"
    ".css"   = "text/css; charset=utf-8"
    ".js"    = "text/javascript; charset=utf-8"
    ".mjs"   = "text/javascript; charset=utf-8"
    ".json"  = "application/json"
    ".jpg"   = "image/jpeg"
    ".jpeg"  = "image/jpeg"
    ".png"   = "image/png"
    ".gif"   = "image/gif"
    ".webp"  = "image/webp"
    ".avif"  = "image/avif"
    ".svg"   = "image/svg+xml"
    ".ico"   = "image/x-icon"
    ".woff"  = "font/woff"
    ".woff2" = "font/woff2"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
try {
    $listener.Start()
} catch {
    Write-Host "Could not start on port $port (already running?). Opening the browser anyway."
    Start-Process "http://localhost:$port/"
    exit
}

Write-Host "Archive is running at http://localhost:$port/  (Ctrl+C to stop)"
Start-Process "http://localhost:$port/"

while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response

    $relPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath).TrimStart("/")
    if ($relPath -eq "") { $relPath = "index.html" }
    $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $relPath))

    if ($fullPath.StartsWith($root) -and (Test-Path $fullPath -PathType Leaf)) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
        $type = $mime[$ext]
        if ($null -eq $type) { $type = "application/octet-stream" }
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        $response.ContentType = $type
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
        $response.StatusCode = 404
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not found")
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    $response.OutputStream.Close()
}
