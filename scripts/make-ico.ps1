Add-Type -AssemblyName System.Drawing
$imgPath = Resolve-Path "public/logo.jpg"
$bmp = [System.Drawing.Bitmap]::FromFile($imgPath)
$thumb = New-Object System.Drawing.Bitmap $bmp, 256, 256
$hIcon = $thumb.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($hIcon)
$fs = [System.IO.File]::Create((Join-Path (Get-Location) "public/logo.ico"))
$icon.Save($fs)
$fs.Close()
$thumb.Dispose()
$bmp.Dispose()
Write-Host "ICO Created successfully"
