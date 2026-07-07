# Prepares photos for the Archive globe.
#
# Run this every time you add pictures to the photos/ folder:
#   right-click > "Run with PowerShell", or from a terminal: .\optimize-photos.ps1
#
# What it does:
#   - Creates a web-friendly copy of each photo in photos/web/ (max 1600px,
#     JPEG, rotation fixed). Your originals are never modified.
#   - Skips photos that already have a web copy.
#   - If photos/manifest.js is still empty, fills it in automatically
#     (date taken from the photo's EXIF data or filename when available).
#   - If manifest.js already has entries (e.g. you've added titles), it does
#     NOT touch it; it prints the new lines for you to paste in yourself.

Add-Type -AssemblyName System.Drawing

$root = $PSScriptRoot
$photoDir = Join-Path $root "photos"
$webDir = Join-Path $photoDir "web"
$manifestPath = Join-Path $photoDir "manifest.js"
$maxEdge = 1600
$jpegQuality = 82

New-Item -ItemType Directory -Force $webDir | Out-Null

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$jpegQuality)

function Get-SafeName([string]$baseName) {
    $s = $baseName.ToLower() -replace "^fxn\s+", "" -replace "\s+", "-" -replace "[^a-z0-9\-_]", ""
    if ($s -eq "") { $s = "photo" }
    return $s
}

$entries = @()
$files = Get-ChildItem $photoDir -File | Where-Object { $_.Extension -match "^\.(jpe?g|png|bmp|gif|tiff?)$" } | Sort-Object Name

foreach ($file in $files) {
    $safe = Get-SafeName([System.IO.Path]::GetFileNameWithoutExtension($file.Name))
    $destName = "$safe.jpg"
    $dest = Join-Path $webDir $destName

    $dateText = ""
    $sortDate = [datetime]::MaxValue

    # Prefer the date the photo was taken (EXIF), else a date in the filename.
    $img = [System.Drawing.Image]::FromFile($file.FullName)
    try {
        if ($img.PropertyIdList -contains 0x9003) {
            $raw = [System.Text.Encoding]::ASCII.GetString($img.GetPropertyItem(0x9003).Value).Trim([char]0).Trim()
            $parsed = [datetime]::MinValue
            if ([datetime]::TryParseExact($raw, "yyyy:MM:dd HH:mm:ss", [Globalization.CultureInfo]::InvariantCulture, "None", [ref]$parsed)) {
                $sortDate = $parsed
                $dateText = $parsed.ToString("d MMMM yyyy", [Globalization.CultureInfo]::InvariantCulture)
            }
        }
        if ($dateText -eq "" -and $file.Name -match "(\d{4})-(\d{2})-(\d{2})") {
            $sortDate = Get-Date -Year $Matches[1] -Month $Matches[2] -Day $Matches[3]
            $dateText = $sortDate.ToString("d MMMM yyyy", [Globalization.CultureInfo]::InvariantCulture)
        }

        if (-not (Test-Path $dest)) {
            # Bake in the EXIF rotation so the copy is upright everywhere.
            if ($img.PropertyIdList -contains 0x0112) {
                switch ($img.GetPropertyItem(0x0112).Value[0]) {
                    3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
                    6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
                    8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
                }
            }
            $scale = [Math]::Min(1.0, $maxEdge / [Math]::Max($img.Width, $img.Height))
            $w = [int]($img.Width * $scale)
            $h = [int]($img.Height * $scale)
            $bmp = New-Object System.Drawing.Bitmap($w, $h)
            $g = [System.Drawing.Graphics]::FromImage($bmp)
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.DrawImage($img, 0, 0, $w, $h)
            $g.Dispose()
            $bmp.Save($dest, $codec, $encParams)
            $bmp.Dispose()
            Write-Host "resized  $($file.Name) -> photos/web/$destName"
        }
    } finally {
        $img.Dispose()
    }

    $entries += [pscustomobject]@{
        Line = "  { src: `"photos/web/$destName`", title: `"`", date: `"$dateText`", place: `"`" },"
        Sort = $sortDate
        Name = $destName
    }
}

[GC]::Collect()

if ($entries.Count -eq 0) {
    Write-Host "No photos found in photos/. Nothing to do."
    exit
}

$entries = $entries | Sort-Object Sort, Name
$manifestText = Get-Content $manifestPath -Raw

if ($manifestText -notmatch "(?m)^\s*\{\s*src\s*:") {
    # Manifest is empty: write it in full.
    $body = ($entries | ForEach-Object { $_.Line }) -join "`n"
    $content = "// Your photo archive. Regenerate web copies with optimize-photos.ps1;`n" +
               "// edit title/date/place freely, they are never overwritten.`n`n" +
               "export const PHOTOS = [`n$body`n];`n"
    Set-Content -Path $manifestPath -Value $content -Encoding utf8
    Write-Host ""
    Write-Host "Wrote photos/manifest.js with $($entries.Count) photos."
} else {
    $new = $entries | Where-Object { $manifestText -notmatch [regex]::Escape($_.Name) }
    if ($new.Count -eq 0) {
        Write-Host ""
        Write-Host "manifest.js already lists all $($entries.Count) photos. Nothing to add."
    } else {
        Write-Host ""
        Write-Host "manifest.js already has entries, so it was left alone."
        Write-Host "Paste these $($new.Count) new lines inside the PHOTOS list:"
        Write-Host ""
        $new | ForEach-Object { Write-Host $_.Line }
    }
}
