<# Compose the approved, locally provided Messi cutout into the HM Legendary
   template. This script only writes the source artwork, not the card catalog.
   Visually review the output before registering it. #>
param([switch]$Preview)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = Join-Path $PSScriptRoot '../anhthebongda/collection-themes-17-source'
$framePath = Join-Path $source 'hm-legendary-blank.png'
$portraitPath = Join-Path $source 'HM-15-portrait.png'
if (!(Test-Path -LiteralPath $portraitPath)) {
    $portraitPath = Join-Path $source 'image(10).webp'
}
if (!(Test-Path -LiteralPath $portraitPath)) {
    throw 'Missing approved image. Save image(10).webp or HM-15-portrait.png in collection-themes-17-source.'
}
$outputPath = Join-Path $source $(if ($Preview) { 'hm-legendary-revised.png' } else { 'hm-legendary.png' })
if (Test-Path -LiteralPath $outputPath) { throw 'Output already exists; review it before replacing.' }

$frame = $portrait = $stream = $art = $canvas = $g = $outG = $mask = $brush = $format = $nameFont = $subtitleFont = $null
try {
    $frame = [Drawing.Image]::FromFile((Resolve-Path -LiteralPath $framePath).Path)
    try {
        $portrait = [Drawing.Image]::FromFile((Resolve-Path -LiteralPath $portraitPath).Path)
    } catch {
        # A Windows WebP codec may be installed even if GDI+ cannot read WebP.
        try {
            Add-Type -AssemblyName PresentationCore
            $uri = [Uri]::new((Resolve-Path -LiteralPath $portraitPath).Path)
            $decoded = [Windows.Media.Imaging.BitmapDecoder]::Create($uri,[Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat,[Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
            $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
            $encoder.Frames.Add($decoded.Frames[0])
            $stream = [IO.MemoryStream]::new()
            $encoder.Save($stream)
            $stream.Position = 0
            $portrait = [Drawing.Image]::FromStream($stream)
        } catch { throw 'Cannot decode original WebP. Save the exact same transparent image as HM-15-portrait.png.' }
    }
    # Work at the template resolution to preserve its ornament geometry.
    if ($frame.Width -ne 1118 -or $frame.Height -ne 1407) { throw 'Unexpected template dimensions.' }
    $art = [Drawing.Bitmap]::new($frame.Width,$frame.Height,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [Drawing.Graphics]::FromImage($art)
    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.DrawImageUnscaled($frame,0,0)

    # Mask the portrait at the stadium window, keeping the clock, film strip,
    # bottom ornaments and lettering in front of the approved photo.
    $mask = [Drawing.Drawing2D.GraphicsPath]::new()
    $coords = @(@(112,232),@(1000,232),@(1051,260),@(1075,301),@(1075,746),@(1050,770),@(1000,771),@(948,773),@(924,797),@(858,796),@(822,808),@(824,774),@(793,755),@(771,738),@(736,742),@(715,752),@(691,760),@(678,748),@(647,722),@(613,704),@(584,694),@(558,691),@(532,694),@(500,703),@(469,720),@(448,747),@(438,768),@(416,761),@(392,743),@(365,740),@(344,743),@(321,754),@(293,776),@(314,789),@(271,797),@(197,812),@(187,789),@(164,779),@(119,770),@(84,773),@(50,751),@(42,705),@(42,307),@(66,259))
    [Drawing.PointF[]]$points = foreach ($p in $coords) { [Drawing.PointF]::new($p[0],$p[1]) }
    $mask.AddPolygon($points)
    $g.SetClip($mask)
    # Cool stadium ambience beneath the photograph: a soft Argentina-blue
    # pool of reflected floodlight, leaving the original gold highlights intact.
    $lightPath = [Drawing.Drawing2D.GraphicsPath]::new()
    $lightPath.AddEllipse(55,225,1008,620)
    $lightBrush = [Drawing.Drawing2D.PathGradientBrush]::new($lightPath)
    try {
        $lightBrush.CenterPoint = [Drawing.PointF]::new(558,470)
        $lightBrush.CenterColor = [Drawing.Color]::FromArgb(150,36,103,164)
        $lightBrush.SurroundColors = [Drawing.Color[]]@([Drawing.Color]::FromArgb(0,36,103,164))
        $g.FillPath($lightBrush,$lightPath)
    } finally { $lightBrush.Dispose(); $lightPath.Dispose() }
    # Uniform scaling only; no portrait generation, face edits or warping.
    $scale = [Math]::Min(650.0/$portrait.Width,650.0/$portrait.Height)
    $w = [single]($portrait.Width*$scale)
    $h = [single]($portrait.Height*$scale)
    $g.DrawImage($portrait,[Drawing.RectangleF]::new([single]((1118-$w)/2),228,$w,$h))
    $g.ResetClip()

    $brush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#42260D'))
    $format = [Drawing.StringFormat]::new()
    $format.Alignment = [Drawing.StringAlignment]::Center
    $format.LineAlignment = [Drawing.StringAlignment]::Center
    $nameFont = [Drawing.Font]::new('Georgia',56,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    $subtitleFont = [Drawing.Font]::new('Georgia',34,[Drawing.FontStyle]::Italic,[Drawing.GraphicsUnit]::Pixel)
    $g.DrawString('Lionel Messi',$nameFont,$brush,[Drawing.RectangleF]::new(120,1102,878,99),$format)
    $g.DrawString('Lifting the world trophy',$subtitleFont,$brush,[Drawing.RectangleF]::new(120,1216,878,104),$format)

    # All Legendary assets use one canvas and display ratio.
    $canvas = [Drawing.Bitmap]::new(1096,1380,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $outG = [Drawing.Graphics]::FromImage($canvas)
    $outG.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $outG.DrawImage($art,[Drawing.Rectangle]::new(0,0,1096,1380))
    $canvas.Save($outputPath,[Drawing.Imaging.ImageFormat]::Png)
    Write-Host "Created $outputPath (1096 x 1380). Review before registration."
} finally {
    foreach ($item in @($outG,$g,$nameFont,$subtitleFont,$format,$brush,$mask,$canvas,$art,$portrait,$frame,$stream)) {
        if ($null -ne $item) { $item.Dispose() }
    }
}
