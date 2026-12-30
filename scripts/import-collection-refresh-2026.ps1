param(
  [string]$SourceDirectory=(Join-Path $PSScriptRoot '../anhthebongda/collection-refresh-2026-source'),
  [string]$OutputDirectory=(Join-Path $PSScriptRoot '../public/collection-3d/assets')
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
# The old asset files are deliberately retained. The newly generated sheets
# are cropped with the entire border and fitted proportionally to 548:690.
$groups=@(
  @{File='rev-wc.png'; Size=@(1118,1407); Cards=@(
    @{Name='WC-06-Spain-2026.png'; Rect=@(1,1,556,700)},
    @{Name='WC-07-Brazil-2002.png'; Rect=@(560,1,556,700)},
    @{Name='WC-09-Italy-2006.png'; Rect=@(1,704,556,700)},
    @{Name='WC-10-Germany-2014.png'; Rect=@(560,704,556,700)}
  )},
  @{File='rev-gbc.png'; Size=@(1118,1407); Cards=@(
    @{Name='GB-02-Harry-Kane-2026.png'; Rect=@(5,2,548,696)},
    @{Name='GB-03-Ousmane-Dembele-2025.png'; Rect=@(565,2,548,696)},
    @{Name='GB-04-Rodri-2024.png'; Rect=@(5,705,548,698)},
    @{Name='GB-05-Karim-Benzema-2022.png'; Rect=@(565,705,548,698)}
  )},
  @{File='rev-gbm.png'; Size=@(1118,1407); Cards=@(
    @{Name='GB-09-Luka-Modric-2018.png'; Rect=@(4,2,552,696)},
    @{Name='GB-11-Lionel-Messi-2023.png'; Rect=@(563,2,552,696)},
    @{Name='GB-13-Johan-Cruyff-1974.png'; Rect=@(4,705,552,696)},
    @{Name='GB-15-Marco-van-Basten-1992.png'; Rect=@(563,705,552,696); Factor=2}
  )},
  @{File='rev-kec.png'; Size=@(1122,1402); Cards=@(
    @{Name='KE-03-Nottingham-Forest-1980.png'; Rect=@(2,2,556,682)},
    @{Name='KE-04-Manchester-City-2023.png'; Rect=@(564,2,556,682)},
    @{Name='KE-06-Paris-Saint-Germain-2026.png'; Rect=@(2,690,556,704)},
    @{Name='KE-10-Chelsea-2021.png'; Rect=@(564,690,556,704)}
  )},
  @{File='rev-kem.png'; Size=@(1118,1407); Cards=@(
    @{Name='KE-11-Liverpool-2019.png'; Rect=@(2,1,555,685)},
    @{Name='KE-13-Manchester-United-2008.png'; Rect=@(561,1,555,685)},
    @{Name='KE-14-Barcelona-2015.png'; Rect=@(2,689,555,709)},
    @{Name='KE-15-Real-Madrid-2024.png'; Rect=@(561,689,555,709); Factor=2}
  )}
)
foreach($group in $groups){
  $source=(Resolve-Path -LiteralPath (Join-Path $SourceDirectory $group.File)).Path
  $b=[Drawing.Bitmap]::new($source)
  try{
    if($b.Width -ne $group.Size[0] -or $b.Height -ne $group.Size[1]){throw "Unexpected sheet size: $($group.File)"}
    foreach($card in $group.Cards){
      $x,$y,$w,$h=$card.Rect
      if($x -lt 0 -or $y -lt 0 -or $x+$w -gt $b.Width -or $y+$h -gt $b.Height){throw "Invalid crop: $($card.Name)"}
      $factor=if($card.Factor){$card.Factor}else{1}
      $tw=548*$factor;$th=690*$factor
      $scale=[Math]::Min($tw/$w,$th/$h)
      $dw=$scale*$w;$dh=$scale*$h
      $crop=$b.Clone([Drawing.Rectangle]::new($x,$y,$w,$h),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $dest=[Drawing.Bitmap]::new($tw,$th,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g=[Drawing.Graphics]::FromImage($dest)
      try{
        $g.Clear([Drawing.Color]::Black)
        $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.CompositingQuality=[Drawing.Drawing2D.CompositingQuality]::HighQuality
        $g.DrawImage($crop,[Drawing.RectangleF]::new(($tw-$dw)/2,($th-$dh)/2,$dw,$dh),[Drawing.RectangleF]::new(0,0,$w,$h),[Drawing.GraphicsUnit]::Pixel)
        $dest.Save((Join-Path $OutputDirectory $card.Name),[Drawing.Imaging.ImageFormat]::Png)
        Write-Output "$($card.Name): ${tw}x${th}"
      }finally{$g.Dispose();$dest.Dispose();$crop.Dispose()}
    }
  }finally{$b.Dispose()}
}
Write-Output 'Imported 20 revised front assets; original art is untouched.'
