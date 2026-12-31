# Renderiza los trazos originales de arcm-logo.svg en los tamaños de instalación.
# Ejecutar desde PowerShell en Windows. No descarga archivos ni cambia datos de la app.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$publicPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../public'))
$iconPath = Join-Path $publicPath 'icons'
New-Item -ItemType Directory -Force -Path $iconPath | Out-Null
Copy-Item -LiteralPath (Join-Path $publicPath 'arcm-logo.svg') -Destination (Join-Path $publicPath 'favicon.svg')
foreach ($item in @(@('arcm-logo-192.png',192,.8),@('arcm-logo-512.png',512,.8),@('arcm-logo-maskable-512.png',512,.62),@('arcm-logo-apple-touch.png',180,.8))) {
 $size=[int]$item[1]; $contentScale=[double]$item[2]
 $bitmap=[System.Drawing.Bitmap]::new($size,$size)
 $graphics=[System.Drawing.Graphics]::FromImage($bitmap)
 $graphics.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
 $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#081224'))
 $graphics.TranslateTransform([single]($size*(1-$contentScale)/2),[single]($size*(1-$contentScale)/2))
 $graphics.ScaleTransform([single]($size*$contentScale/64),[single]($size*$contentScale/64))
 $a=[System.Drawing.Drawing2D.GraphicsPath]::new()
 $a.AddPolygon([System.Drawing.PointF[]]@([System.Drawing.PointF]::new(3,58),[System.Drawing.PointF]::new(32,3),[System.Drawing.PointF]::new(61,58),[System.Drawing.PointF]::new(53,58),[System.Drawing.PointF]::new(32,15),[System.Drawing.PointF]::new(11,58)))
 # Extender el color final evita que GDI repita el degradado al pie de la A.
 $steel=[System.Drawing.Drawing2D.LinearGradientBrush]::new([System.Drawing.PointF]::new(3,3),[System.Drawing.PointF]::new(84.2,113),[System.Drawing.Color]::White,[System.Drawing.ColorTranslator]::FromHtml('#747888'))
 $blend=[System.Drawing.Drawing2D.ColorBlend]::new(4)
 $blend.Colors=[System.Drawing.Color[]]@([System.Drawing.Color]::White,[System.Drawing.ColorTranslator]::FromHtml('#e2e3e8'),[System.Drawing.ColorTranslator]::FromHtml('#747888'),[System.Drawing.ColorTranslator]::FromHtml('#747888'))
 $blend.Positions=[single[]]@(0,.3,.5,1); $steel.InterpolationColors=$blend
 $graphics.FillPath($steel,$a)
 $arc=[System.Drawing.Drawing2D.GraphicsPath]::new()
 $arc.AddBezier(3,58,[single](43/3),[single](118/3),[single](95/3),[single](103/3),55,43)
 $arc.AddBezier(55,43,35,39,[single](61/3),44,11,58)
 $arc.CloseFigure()
 $gold=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#f7be50'))
 $edge=[System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml('#ffdd8a'),1)
 $graphics.FillPath($gold,$arc); $graphics.DrawPath($edge,$arc)
 $bitmap.Save((Join-Path $iconPath $item[0]),[System.Drawing.Imaging.ImageFormat]::Png)
 $edge.Dispose(); $gold.Dispose(); $arc.Dispose(); $steel.Dispose(); $a.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
