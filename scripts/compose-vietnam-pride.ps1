<# Render the Vietnam Pride source sheets with definitive Vietnamese names.
   Run without -Install to stage all 15 cards for visual review. -Install copies
   the verified artwork to the collection preview; registration is separate. #>
param([switch]$Install)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$source = Join-Path $root 'anhthebongda/collection-themes-32-source'
$assets = Join-Path $root 'public/collection-3d/assets'
$catalog = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $root 'tools/collection-3d/collection-catalog.json') | ConvertFrom-Json
$theme = $catalog.themes | Where-Object code -eq 'VP'
if (!$theme -or $theme.cards.Count -ne 15) { throw 'Expected the 15 Vietnam Pride catalog cards.' }
$rendered = Join-Path $source 'rendered'
if (!(Test-Path -LiteralPath $rendered)) { New-Item -ItemType Directory -Path $rendered | Out-Null }

$groups = @(
    @{ File='vp-common-a.png';   First=0;  Cols=3; Rows=1; Width=1935; Height=813;  NameY=620; Label=$false },
    @{ File='vp-common-b.png';   First=3;  Cols=3; Rows=1; Width=1935; Height=813;  NameY=620; Label=$false },
    @{ File='vp-uncommon.png';   First=6;  Cols=2; Rows=2; Width=1117; Height=1408; NameY=610; Label=$false },
    @{ File='vp-rare-epic.png';  First=10; Cols=2; Rows=2; Width=1118; Height=1407; NameY=628; Label=$true; LabelY=590 },
    @{ File='vp-legendary.png';  First=14; Cols=1; Rows=1; Width=1118; Height=1407; NameY=627; Label=$true; LabelY=590 }
)
$colorByRarity = @{ rare=@('#305B9E','#101A37','#DAD7CC'); epic=@('#773AA2','#280F35','#DAD7CC'); legendary=@('#A56C17','#4B1B0E','#E8BE65') }
$culture = [Globalization.CultureInfo]::GetCultureInfo('vi-VN')
$nameBrush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#2D1C12'))
$format = [Drawing.StringFormat]::new()
$format.Alignment = [Drawing.StringAlignment]::Center
$format.LineAlignment = [Drawing.StringAlignment]::Center
$format.FormatFlags = [Drawing.StringFormatFlags]::NoWrap

try {
    foreach ($group in $groups) {
        $sheet = [Drawing.Image]::FromFile((Join-Path $source $group.File))
        try {
            if ($sheet.Width -ne $group.Width -or $sheet.Height -ne $group.Height) { throw "Unexpected dimensions: $($group.File)" }
            for ($i=0; $i -lt $group.Cols*$group.Rows; $i++) {
                $info = $theme.cards[$group.First+$i]
                $col = $i % $group.Cols; $row = [Math]::Floor($i/$group.Cols)
                $x0 = [int][Math]::Round($col*$sheet.Width/$group.Cols); $x1 = [int][Math]::Round(($col+1)*$sheet.Width/$group.Cols)
                $y0 = [int][Math]::Round($row*$sheet.Height/$group.Rows); $y1 = [int][Math]::Round(($row+1)*$sheet.Height/$group.Rows)
                $factor = if ($info.rarity -eq 'legendary') { 2 } else { 1 }
                $w = 548*$factor; $h = 690*$factor
                $card = [Drawing.Bitmap]::new($w,$h,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
                $g = [Drawing.Graphics]::FromImage($card)
                $nameFont = $rarityFont = $rarityBrush = $null
                try {
                    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                    $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
                    $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
                    $g.DrawImage($sheet,[Drawing.Rectangle]::new(0,0,$w,$h),[Drawing.Rectangle]::new($x0,$y0,($x1-$x0),($y1-$y0)),[Drawing.GraphicsUnit]::Pixel)
                    if ($group.Label) {
                        $palette = $colorByRarity[$info.rarity]
                        $badgeWidth = if ($info.rarity -eq 'legendary') { 244 } else { 190 }
                        $bx = (548-$badgeWidth)/2; $by = $group.LabelY-13
                        $rect = [Drawing.RectangleF]::new($bx*$factor,$by*$factor,$badgeWidth*$factor,26*$factor)
                        $badge = [Drawing.Drawing2D.GraphicsPath]::new()
                        $pts = @(@(($bx+13),$by),@(($bx+$badgeWidth-13),$by),@(($bx+$badgeWidth),($by+13)),@(($bx+$badgeWidth-13),($by+26)),@(($bx+13),($by+26)),@($bx,($by+13)))
                        [Drawing.PointF[]]$polygon = foreach($pt in $pts){[Drawing.PointF]::new($pt[0]*$factor,$pt[1]*$factor)}
                        $badge.AddPolygon($polygon)
                        $badgeFill = [Drawing.Drawing2D.LinearGradientBrush]::new($rect,[Drawing.ColorTranslator]::FromHtml($palette[0]),[Drawing.ColorTranslator]::FromHtml($palette[1]),[Drawing.Drawing2D.LinearGradientMode]::Vertical)
                        $badgePen = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml($palette[2]),[single](2*$factor))
                        try {$g.FillPath($badgeFill,$badge); $g.DrawPath($badgePen,$badge)} finally {$badgePen.Dispose();$badgeFill.Dispose();$badge.Dispose()}
                        $rarityFont = [Drawing.Font]::new('Georgia',[single](19*$factor),[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
                        $rarityBrush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#FFF0C8'))
                        $g.DrawString($info.rarity.ToUpperInvariant(),$rarityFont,$rarityBrush,$rect,$format)
                    }
                    $title = $info.title.ToUpper($culture)
                    # Fit the full Vietnamese name, including all diacritics, without horizontal stretching.
                    for ($size=35; $size -ge 20; $size--) {
                        if ($nameFont) { $nameFont.Dispose() }
                        $nameFont = [Drawing.Font]::new('Times New Roman',[single]($size*$factor),[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
                        if ($g.MeasureString($title,$nameFont).Width -le 465*$factor) { break }
                    }
                    $g.DrawString($title,$nameFont,$nameBrush,[Drawing.RectangleF]::new(33*$factor,($group.NameY-25)*$factor,482*$factor,50*$factor),$format)
                    $file = Join-Path $rendered ($info.id+'-Front.png')
                    $card.Save($file,[Drawing.Imaging.ImageFormat]::Png)
                    Write-Host "$($info.id) $title - ${w}x${h}"
                } finally {
                    foreach ($item in @($nameFont,$rarityFont,$rarityBrush,$g,$card)) { if ($item) { $item.Dispose() } }
                }
            }
        } finally { $sheet.Dispose() }
    }
} finally { $nameBrush.Dispose(); $format.Dispose() }

if ($Install) {
    foreach ($info in $theme.cards) {
        $file = $info.id+'-Front.png'
        Copy-Item -LiteralPath (Join-Path $rendered $file) -Destination (Join-Path $assets $file) -Force
    }
    Write-Host 'Vietnam Pride artwork installed.'
}
